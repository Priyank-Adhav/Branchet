import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { Compartment } from '@codemirror/state';
import { basicSetup } from 'codemirror';
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from '@codemirror/view';

const latexHighlighting = ViewPlugin.fromClass(class {
  decorations: DecorationSet;

  constructor(view: EditorView) {
    this.decorations = highlightLatex(view);
  }

  update(update: ViewUpdate): void {
    if (update.docChanged) this.decorations = highlightLatex(update.view);
  }
}, { decorations: plugin => plugin.decorations });

function highlightLatex(view: EditorView): DecorationSet {
  const marks: Array<{ from: number; to: number; className: string }> = [];
  const commandPattern = /\\[a-zA-Z@]+|\\.|[{}\[\]]|[$&_^~]/g;

  for (let lineNumber = 1; lineNumber <= view.state.doc.lines; lineNumber++) {
    const line = view.state.doc.line(lineNumber);
    const text = line.text;
    let commentAt = -1;
    for (let index = 0; index < text.length; index++) {
      if (text[index] !== '%') continue;
      let slashes = 0;
      for (let previous = index - 1; previous >= 0 && text[previous] === '\\'; previous--) slashes++;
      if (slashes % 2 === 0) { commentAt = index; break; }
    }

    const code = commentAt < 0 ? text : text.slice(0, commentAt);
    commandPattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = commandPattern.exec(code))) {
      const token = match[0];
      const from = line.from + match.index;
      if (token.startsWith('\\') && token.length > 1) {
        marks.push({ from, to: from + token.length, className: 'cm-latex-command' });
        if (token === '\\begin' || token === '\\end') {
          const environment = /\s*\{([^}]+)\}/.exec(code.slice(match.index + token.length));
          if (environment) {
            const nameStart = from + token.length + environment[0].indexOf(environment[1]);
            marks.push({ from: nameStart, to: nameStart + environment[1].length, className: 'cm-latex-environment' });
          }
        }
      } else if ('{}[]'.includes(token)) {
        marks.push({ from, to: from + token.length, className: 'cm-latex-bracket' });
      } else {
        marks.push({ from, to: from + token.length, className: 'cm-latex-operator' });
      }
    }
    if (commentAt >= 0) marks.push({ from: line.from + commentAt, to: line.to, className: 'cm-latex-comment' });
  }

  return Decoration.set(marks
    .sort((a, b) => a.from - b.from || a.to - b.to)
    .map(mark => Decoration.mark({ class: mark.className }).range(mark.from, mark.to)));
}

const latexHighlightTheme = EditorView.theme({
  '.cm-latex-command': { color: '#577fbd', fontWeight: '600' },
  '.cm-latex-environment': { color: '#8b5dab', fontWeight: '600' },
  '.cm-latex-bracket': { color: '#b16c36' },
  '.cm-latex-operator': { color: '#b24d62', fontWeight: '600' },
  '.cm-latex-comment': { color: '#78867a', fontStyle: 'italic' },
  '&.cm-focused .cm-selectionBackground, ::selection': { backgroundColor: 'var(--selection-bg)', color: 'var(--selection-ink)' },
}, { dark: false });

@Component({
  selector: 'app-latex-editor',
  standalone: true,
  template: '<div #editorHost class="editor-host"></div>',
  styleUrl: './latex-editor.component.scss',
})
export class LatexEditorComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() value = '';
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild('editorHost', { static: true }) private editorHost!: ElementRef<HTMLDivElement>;

  private view: EditorView | null = null;
  private applyingInput = false;
  private readonly editable = new Compartment();

  ngAfterViewInit(): void {
    this.view = new EditorView({
      parent: this.editorHost.nativeElement,
      doc: this.value,
      extensions: [
        basicSetup,
        latexHighlighting,
        latexHighlightTheme,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          'aria-label': 'LaTeX source',
          autocorrect: 'off',
          autocapitalize: 'off',
          spellcheck: 'false',
        }),
        this.editable.of(EditorView.editable.of(!this.disabled)),
        EditorView.updateListener.of(update => {
          if (update.docChanged && !this.applyingInput) this.valueChange.emit(update.state.doc.toString());
        }),
      ],
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.view) return;
    if (changes['disabled']) this.view.dispatch({ effects: this.editable.reconfigure(EditorView.editable.of(!this.disabled)) });
    if (changes['value'] && this.value !== this.view.state.doc.toString()) {
      this.applyingInput = true;
      this.view.dispatch({ changes: { from: 0, to: this.view.state.doc.length, insert: this.value } });
      this.applyingInput = false;
    }
  }

  ngOnDestroy(): void {
    this.view?.destroy();
    this.view = null;
  }

  reveal(position: number): void {
    if (!this.view) return;
    const cursor = Math.max(0, Math.min(position, this.view.state.doc.length));
    this.view.dispatch({ selection: { anchor: cursor }, scrollIntoView: true });
    this.view.focus();
  }
}
