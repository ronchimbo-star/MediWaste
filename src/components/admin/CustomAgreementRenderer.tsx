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

export function parseCustomContent(raw: unknown): CustomContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.sections) || obj.sections.length === 0) return null;
  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Service Agreement',
    intro: typeof obj.intro === 'string' ? obj.intro : '',
    sections: (obj.sections as Record<string, unknown>[]).map((s) => ({
      heading: typeof s.heading === 'string' ? s.heading : '',
      paragraphs: Array.isArray(s.paragraphs) ? (s.paragraphs as string[]) : undefined,
      bullets: Array.isArray(s.bullets) ? (s.bullets as string[]) : undefined,
      table: Array.isArray(s.table) ? (s.table as string[][]) : undefined,
    })),
  };
}

export default function CustomAgreementRenderer({ content }: { content: CustomContent }) {
  return (
    <div className="space-y-8 text-gray-700">
      {content.intro && <p className="text-gray-700">{content.intro}</p>}

      {content.sections.map((section, sIdx) => (
        <div key={sIdx}>
          <h2 className="text-xl font-bold text-gray-900 mb-3">{section.heading}</h2>

          {section.paragraphs?.map((p, i) => (
            <p key={i} className="mb-2">{p}</p>
          ))}

          {section.table && section.table.length > 0 && (
            <div className="my-3 overflow-x-auto">
              <table className="w-full text-sm border border-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {section.table[0].map((cell, i) => (
                      <th key={i} className="px-3 py-2 text-left font-semibold text-gray-700 border-b border-gray-200">
                        {cell}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {section.table.slice(1).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-gray-700">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section.bullets && section.bullets.length > 0 && (
            <ul className="list-disc pl-6 space-y-2">
              {section.bullets.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
