'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import { cn } from '@/lib/utils';
import { forwardRef, useImperativeHandle } from 'react';
import {
  Bold, Italic, Underline as UnderlineIcon, List, ListOrdered,
  Heading2, Undo, Redo, RemoveFormatting,
} from 'lucide-react';

// ─── Public handle (for forwardRef) ──────────────────────────────────────────

export interface RichTextEditorHandle {
  setContent: (html: string) => void;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface RichTextEditorProps {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  minHeight?: string;
  required?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

export const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function RichTextEditor(
    { value, onChange, placeholder = '', label, error, minHeight = '120px', required },
    ref,
  ) {
    const editor = useEditor({
      immediatelyRender: false,
      extensions: [
        StarterKit.configure({ heading: { levels: [2, 3] } }),
        Underline,
        Placeholder.configure({ placeholder }),
      ],
      content: value || '',
      onUpdate: ({ editor }) => {
        onChange?.(editor.getHTML());
      },
      editorProps: {
        attributes: {
          class: cn(
            'prose prose-sm max-w-none px-4 py-3 focus:outline-none',
            'text-[var(--text)] [&_h2]:text-base [&_h2]:font-bold [&_h2]:mb-1',
            '[&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mb-1',
            '[&_ul]:list-disc [&_ul]:ml-4 [&_ol]:list-decimal [&_ol]:ml-4',
            '[&_p]:mb-1 [&_li]:mb-0.5',
            '[&_.is-editor-empty:first-child::before]:text-[var(--text-faint)]',
            '[&_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]',
            '[&_.is-editor-empty:first-child::before]:float-left',
            '[&_.is-editor-empty:first-child::before]:h-0',
            '[&_.is-editor-empty:first-child::before]:pointer-events-none',
          ),
          style: `min-height: ${minHeight}`,
        },
      },
    });

    // Expose setContent to parent via ref
    useImperativeHandle(ref, () => ({
      setContent: (html: string) => {
        if (!editor) return;
        editor.commands.setContent(html, { emitUpdate: true });
      },
    }), [editor]);

    if (!editor) return null;

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
            {label} {required && <span className="text-[var(--danger)]">*</span>}
          </label>
        )}
        <div
          className={cn(
            'rounded-xl border overflow-hidden transition-all duration-200',
            'bg-[var(--surface)] dark:bg-[var(--card)]',
            error
              ? 'border-[var(--danger)] ring-2 ring-[var(--danger)]/10'
              : 'border-[var(--border)] focus-within:ring-2 focus-within:ring-[var(--primary)]/20 focus-within:border-[var(--primary)]/50 hover:border-[var(--border-hover)]',
          )}
        >
          {/* Toolbar */}
          <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-[var(--border)] bg-[var(--card-hover)]/50 flex-wrap">
            <ToolbarBtn active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()} title="Gras">
              <Bold size={14} />
            </ToolbarBtn>
            <ToolbarBtn active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italique">
              <Italic size={14} />
            </ToolbarBtn>
            <ToolbarBtn active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Souligné">
              <UnderlineIcon size={14} />
            </ToolbarBtn>

            <div className="w-px h-4 bg-[var(--border)] mx-1" />

            <ToolbarBtn active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Titre">
              <Heading2 size={14} />
            </ToolbarBtn>

            <div className="w-px h-4 bg-[var(--border)] mx-1" />

            <ToolbarBtn active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Liste à puces">
              <List size={14} />
            </ToolbarBtn>
            <ToolbarBtn active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Liste numérotée">
              <ListOrdered size={14} />
            </ToolbarBtn>

            <div className="w-px h-4 bg-[var(--border)] mx-1" />

            <ToolbarBtn onClick={() => editor.chain().focus().clearNodes().unsetAllMarks().run()} title="Effacer le formatage">
              <RemoveFormatting size={14} />
            </ToolbarBtn>

            <div className="flex-1" />

            <ToolbarBtn onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} title="Annuler">
              <Undo size={14} />
            </ToolbarBtn>
            <ToolbarBtn onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} title="Rétablir">
              <Redo size={14} />
            </ToolbarBtn>
          </div>

          {/* Editor content */}
          <EditorContent editor={editor} />
        </div>
        {error && (
          <p className="text-xs text-[var(--danger)] flex items-center gap-1">
            <span>⚠</span>{error}
          </p>
        )}
      </div>
    );
  },
);

// ─── Toolbar button ───────────────────────────────────────────────────────────

function ToolbarBtn({
  children, active, disabled, onClick, title,
}: {
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        'p-1.5 rounded-lg transition-all duration-150',
        active
          ? 'bg-[var(--primary-bg)] text-[var(--primary)] shadow-sm'
          : 'text-[var(--text-muted)] hover:bg-[var(--card-hover)] hover:text-[var(--text)]',
        disabled && 'opacity-30 cursor-not-allowed',
      )}
    >
      {children}
    </button>
  );
}
