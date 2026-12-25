import { Component, Input, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'app-markdown-message',
  standalone: true,
  template: '<div class="markdown-content" [innerHTML]="html"></div>',
  // Markdown descendants are inserted via innerHTML. Scope their styles in SCSS.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './markdown-message.component.scss',
})
export class MarkdownMessageComponent {
  @Input() content = '';

  get html(): string {
    const lines = this.content.replaceAll('\r\n', '\n').split('\n');
    const output: string[] = [];
    let paragraph: string[] = [];
    let list: 'ul' | 'ol' | '' = '';
    let quote: string[] = [];
    let code: string[] | null = null;

    const flushParagraph = (): void => {
      if (paragraph.length) output.push('<p>' + paragraph.map(line => this.inline(line)).join('<br>') + '</p>');
      paragraph = [];
    };
    const flushList = (): void => {
      if (list) output.push('</' + list + '>');
      list = '';
    };
    const flushQuote = (): void => {
      if (quote.length) output.push('<blockquote>' + quote.map(line => '<p>' + this.inline(line) + '</p>').join('') + '</blockquote>');
      quote = [];
    };

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (code) {
        if (/^\s*```/.test(line)) {
          output.push('<pre><code>' + code.map(part => this.escape(part)).join('\n') + '</code></pre>');
          code = null;
        } else code.push(line);
        continue;
      }
      if (/^\s*```/.test(line)) {
        flushParagraph(); flushList(); flushQuote();
        code = [];
        continue;
      }
      const tableDelimiter = lines[index + 1]?.trim() || '';
      if (line.includes('|') && /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(tableDelimiter)) {
        flushParagraph(); flushList(); flushQuote();
        const header = this.tableCells(line);
        const rows: string[][] = [];
        index += 2;
        while (index < lines.length && lines[index].includes('|') && lines[index].trim()) rows.push(this.tableCells(lines[index++]));
        index--;
        output.push('<table><thead><tr>' + header.map(cell => '<th>' + this.inline(cell) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(row => '<tr>' + header.map((_, cellIndex) => '<td>' + this.inline(row[cellIndex] || '') + '</td>').join('') + '</tr>').join('') + '</tbody></table>');
        continue;
      }
      const heading = line.match(/^\s{0,3}(#{1,4})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        flushParagraph(); flushList(); flushQuote();
        const level = Math.min(heading[1].length, 4);
        output.push('<h' + level + '>' + this.inline(heading[2]) + '</h' + level + '>');
        continue;
      }
      if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) {
        flushParagraph(); flushList(); flushQuote(); output.push('<hr>'); continue;
      }
      const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
      const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
      if (unordered || ordered) {
        flushParagraph(); flushQuote();
        const nextList = ordered ? 'ol' : 'ul';
        if (list && list !== nextList) flushList();
        if (!list) { list = nextList; output.push('<' + list + '>'); }
        output.push('<li>' + this.inline((unordered || ordered)![1]) + '</li>');
        continue;
      }
      const quoteLine = line.match(/^\s*>\s?(.*)$/);
      if (quoteLine) { flushParagraph(); flushList(); quote.push(quoteLine[1]); continue; }
      if (!line.trim()) { flushParagraph(); flushList(); flushQuote(); continue; }
      flushList(); flushQuote(); paragraph.push(line);
    }
    if (code) output.push('<pre><code>' + code.map(part => this.escape(part)).join('\n') + '</code></pre>');
    flushParagraph(); flushList(); flushQuote();
    return output.join('');
  }

  private inline(value: string): string {
    const replacements: string[] = [];
    const hold = (html: string): string => {
      const marker = '\uE000' + replacements.length + '\uE001';
      replacements.push(html);
      return marker;
    };
    let text = value.replace(/`([^`]+)`/g, (_match, code: string) => hold('<code>' + this.escape(code) + '</code>'));
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/gi,
      (_match, label: string, url: string) => hold('<a href="' + this.escape(url) + '" target="_blank" rel="noopener noreferrer">' + this.inline(label) + '</a>'));
    let safe = this.escape(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|[^~])~~(.+?)~~/g, '$1<del>$2</del>');
    replacements.forEach((replacement, index) => { safe = safe.replaceAll('\uE000' + index + '\uE001', replacement); });
    return safe;
  }

  private tableCells(line: string): string[] {
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => cell.trim());
  }

  private escape(value: string): string {
    return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  }
}
