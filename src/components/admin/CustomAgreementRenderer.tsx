export interface CustomSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: string[][];
}

export interface CustomContent {
  title: string;
  intro: string;
  sections: CustomSection[];
}

const listLabels = new Set([
  'waste streams covered',
  'waste streams covered include',
  'services included',
  'included services',
  'excluded services',
  'container supply',
  'documentation',
  'collection address',
  'payment terms',
  'collection model',
  'minimum commitment',
]);

function normaliseText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

function getLabel(value: string): string | null {
  const match = value.match(/^([^:]{2,48}):\s*/);
  return match ? normaliseText(match[1]) : null;
}

function splitListValue(value: string): string[] {
  const ewcItems = value.match(/[^,]+?\s*\(EWC\s+[^)]+\)(?:,|$)/gi);
  if (ewcItems && ewcItems.length > 1) {
    return ewcItems.map((item) => item.replace(/,\s*$/, '').trim()).filter(Boolean);
  }

  return value
    .split(/,\s+(?=[A-Z])/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function canonicalLabel(label: string): string {
  if (label.startsWith('waste streams covered')) return 'waste streams covered';
  return label;
}

function isWasteStreamLabel(label: string | null): boolean {
  return label ? canonicalLabel(label) === 'waste streams covered' : false;
}

function isItemListLabel(label: string): boolean {
  return label === 'waste streams covered' || label.includes('services');
}

function uniqueItems(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const normalised = normaliseText(item).replace(/[.]$/, '');
    if (!normalised || seen.has(normalised)) return false;
    seen.add(normalised);
    return true;
  });
}

function renderParagraph(text: string, key: string, additionalItems: string[] = []) {
  const match = text.match(/^([^:]{2,48}):\s*(.+)$/s);
  const rawLabel = match ? normaliseText(match[1]) : null;
  const label = rawLabel ? canonicalLabel(rawLabel) : null;

  if (match && label && listLabels.has(rawLabel || label)) {
    const items = isItemListLabel(label)
      ? uniqueItems([...splitListValue(match[2]), ...additionalItems])
      : [match[2].trim()];

    return (
      <div key={key} className="mb-4">
        <p className="font-semibold text-gray-900 leading-7">{match[1]}:</p>
        {isItemListLabel(label) ? (
          <ul className="list-disc pl-6 space-y-1 leading-7">
            {items.map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        ) : (
          <p className="leading-7">{items[0]}</p>
        )}
      </div>
    );
  }

  return <p key={key} className="mb-3 leading-7">{text}</p>;
}

function removeTableDuplicates(paragraph: string, tableText: string): string {
  if (!tableText || !/£\s*\d/.test(paragraph)) return paragraph;

  const sentences = paragraph.split(/(?<=[!?])\s+|(?<=[.])\s+(?=[A-Z][a-z])/);
  const remaining = sentences.filter((sentence) => {
    const prices = sentence.match(/£\s*[\d,.]+(?:\s*\/\s*[\w-]+)?/g) || [];
    return prices.length === 0 || !prices.every((price) => tableText.includes(normaliseText(price)));
  });

  return remaining.join(' ').trim();
}

export function parseCustomContent(raw: unknown): CustomContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sections) || obj.sections.length === 0) return null;

  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Service Agreement',
    intro: typeof obj.intro === 'string' ? obj.intro : '',
    sections: (obj.sections as Record<string, unknown>[]).map((section) => ({
      heading: typeof section.heading === 'string' ? section.heading : '',
      paragraphs: Array.isArray(section.paragraphs)
        ? section.paragraphs.filter((paragraph): paragraph is string => typeof paragraph === 'string' && paragraph.trim().length > 0)
        : undefined,
      bullets: Array.isArray(section.bullets)
        ? section.bullets.filter((bullet): bullet is string => typeof bullet === 'string' && bullet.trim().length > 0)
        : undefined,
      table: Array.isArray(section.table)
        ? section.table
            .filter((row): row is unknown[] => Array.isArray(row))
            .map((row) => row.filter((cell): cell is string => typeof cell === 'string').map((cell) => cell.trim()))
            .filter((row) => row.length > 0)
        : undefined,
    })),
  };
}

export default function CustomAgreementRenderer({ content }: { content: CustomContent }) {
  return (
    <div className="space-y-8 text-gray-700">
      {content.intro && <p className="leading-7">{content.intro}</p>}

      {content.sections.map((section, sectionIndex) => {
        const tableText = (section.table || []).flat().map(normaliseText).join(' ');
        const paragraphs = (section.paragraphs || [])
          .map((paragraph) => removeTableDuplicates(paragraph, tableText))
          .filter(Boolean);
        const streamParagraphIndex = paragraphs.findIndex((paragraph) => isWasteStreamLabel(getLabel(paragraph)));
        const additionalStreamItems = streamParagraphIndex >= 0
          ? (section.bullets || []).flatMap((bullet) => {
              const match = bullet.match(/^([^:]{2,48}):\s*(.+)$/s);
              return match && isWasteStreamLabel(getLabel(bullet)) ? splitListValue(match[2]) : [];
            })
          : [];
        const paragraphLabels = new Set(
          paragraphs
            .map(getLabel)
            .filter((label): label is string => Boolean(label))
            .map(canonicalLabel),
        );
        const bullets = (section.bullets || []).filter((bullet) => {
          const label = getLabel(bullet);
          if (streamParagraphIndex >= 0 && isWasteStreamLabel(label)) return false;
          return !label || !paragraphLabels.has(canonicalLabel(label));
        });

        return (
          <section key={sectionIndex} className="break-inside-avoid">
            <h2 className="text-xl font-bold text-gray-900 mb-4 leading-tight">{section.heading}</h2>

            {paragraphs.map((paragraph, index) => renderParagraph(
              paragraph,
              `paragraph-${index}`,
              index === streamParagraphIndex ? additionalStreamItems : [],
            ))}

            {section.table && section.table.length > 0 && (
              <div className="my-4 overflow-x-auto break-inside-avoid">
                <table className="w-full text-sm border border-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      {section.table[0].map((cell, index) => (
                        <th key={index} className="px-3 py-3 text-left font-semibold text-gray-700 border-b border-gray-200">
                          {cell}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {section.table.slice(1).map((row, rowIndex) => (
                      <tr key={rowIndex} className="align-top">
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} className="px-3 py-3 text-gray-700">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {bullets.length > 0 && (
              <ul className="list-disc pl-6 space-y-2 leading-7">
                {bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
