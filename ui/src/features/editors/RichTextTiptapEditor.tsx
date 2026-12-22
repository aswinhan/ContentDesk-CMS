import { useEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import DOMPurify from 'dompurify'
import { Bold, Code, Italic, Link2 } from 'lucide-react'
import { cn } from '@/design-system/utils/cn'

export interface RichTextTiptapEditorProps {
  value: string
  onChange: (sanitizedHtml: string) => void
  ariaLabel?: string
}

const ALLOWED_TAGS = ['p', 'strong', 'em', 'code', 'a', 'br']
const ALLOWED_ATTR = ['href', 'target', 'rel']

export function sanitizeRichHtml(rawHtml: string): string {
  return DOMPurify.sanitize(rawHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  })
}

export function RichTextTiptapEditor({
  value,
  onChange,
  ariaLabel = 'RichText HTML Source Editor',
}: RichTextTiptapEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        bulletList: false,
        orderedList: false,
        codeBlock: false,
        horizontalRule: false,
      }),
    ],
    content: sanitizeRichHtml(value),
    editorProps: {
      attributes: {
        'aria-label': ariaLabel,
        class:
          'min-h-[116px] px-3.5 py-3 text-[13.5px] leading-[1.6] text-text-primary focus:outline-none [&_code]:rounded-[6px] [&_code]:bg-kpi-sky-bg [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px] [&_code]:text-kpi-sky-text [&_a]:text-primary [&_a]:underline',
      },
      transformPastedHTML(html) {
        return sanitizeRichHtml(html)
      },
    },
    onUpdate({ editor: ed }) {
      onChange(sanitizeRichHtml(ed.getHTML()))
    },
  })

  useEffect(() => {
    if (!editor) return
    const next = sanitizeRichHtml(value)
    if (editor.getHTML() !== next && !editor.isFocused) {
      editor.commands.setContent(next, { emitUpdate: false })
    }
  }, [editor, value])

  if (!editor) {
    return (
      <div className="min-h-[156px] rounded-[12px] border border-border-subtle bg-surface-subtle p-3" />
    )
  }

  const toggleLink = () => {
    const prevUrl = editor.getAttributes('link').href as string | undefined
    const nextUrl = prevUrl ? '' : 'https://new.abb.com/drives'
    if (!nextUrl) {
      editor.chain().focus().unsetMark('link').run()
    } else {
      editor
        .chain()
        .focus()
        .setMark('link', { href: nextUrl, target: '_blank', rel: 'noopener noreferrer' })
        .run()
    }
  }

  return (
    <div className="overflow-hidden rounded-[12px] border border-border-subtle bg-surface-subtle transition-colors focus-within:border-border-strong focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/20">
      {/* Minimal Toolbar */}
      <div className="flex items-center gap-1 border-b border-border-subtle bg-surface px-2.5 py-1.5">
        <button
          type="button"
          aria-label="Bold"
          aria-pressed={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={cn(
            'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors',
            editor.isActive('bold')
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
          )}
        >
          <Bold className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          aria-label="Italic"
          aria-pressed={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={cn(
            'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors',
            editor.isActive('italic')
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
          )}
        >
          <Italic className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          aria-label="Inline Code"
          aria-pressed={editor.isActive('code')}
          onClick={() => editor.chain().focus().toggleCode().run()}
          className={cn(
            'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors',
            editor.isActive('code')
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
          )}
        >
          <Code className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          aria-label="Insert Link"
          aria-pressed={editor.isActive('link')}
          onClick={toggleLink}
          className={cn(
            'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] transition-colors',
            editor.isActive('link')
              ? 'bg-chip-active-bg text-chip-active-text'
              : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary',
          )}
        >
          <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>

        <span className="ml-auto font-mono text-[10.5px] font-medium text-text-muted">
          DOMPurify Sanitized HTML
        </span>
      </div>

      <EditorContent editor={editor} />
    </div>
  )
}
