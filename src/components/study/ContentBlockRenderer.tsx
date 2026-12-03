import { AlertTriangle, ArrowLeftRight } from 'lucide-react';
import type { ContentBlock } from '../../types';
import { CodeBlock } from './CodeBlock';

interface ContentBlockRendererProps {
  blocks: ContentBlock[];
}

export function ContentBlockRenderer({ blocks }: ContentBlockRendererProps) {
  return (
    <>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'paragraph':
            return <p key={index}>{block.text}</p>;

          case 'code':
            return (
              <CodeBlock
                key={index}
                code={block.code}
                language={block.language}
                title={block.title}
                pptRef={block.pptRef}
              />
            );

          case 'list':
            return (
              <div key={index} className="content-list-block">
                {block.title && (
                  <h4 className="content-block-title">{block.title}</h4>
                )}
                <ul className="content-ul">
                  {block.items.map((item, itemIdx) => (
                    <li key={itemIdx}>{item}</li>
                  ))}
                </ul>
              </div>
            );

          case 'table':
            return (
              <div key={index} className="table-wrap">
                {block.title && (
                  <div className="code-card-head">
                    <span className="code-card-title">{block.title}</span>
                  </div>
                )}
                <table className="study-table">
                  <thead>
                    <tr>
                      {block.headers.map((header, hIdx) => (
                        <th key={hIdx}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'trap':
            return (
              <div key={index} className="trap-box">
                <div className="trap-header">
                  <AlertTriangle size={17} strokeWidth={1.7} />
                  <span>{block.title}</span>
                </div>
                <p style={{ marginBottom: block.wrongCode || block.rightCode ? 10 : 0 }}>
                  {block.body}
                </p>
                {(block.wrongCode || block.rightCode) && (
                  <div className="trap-compare-grid">
                    <span className="trap-scroll-hint">
                      <ArrowLeftRight size={14} aria-hidden="true" /> 长代码可左右滑动
                    </span>
                    {block.wrongCode && (
                      <div>
                        <div className="trap-code-label is-wrong">常见误写</div>
                        <pre>
                          <code>{block.wrongCode}</code>
                        </pre>
                      </div>
                    )}
                    {block.rightCode && (
                      <div>
                        <div className="trap-code-label is-right">正确写法</div>
                        <pre>
                          <code>{block.rightCode}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );

          case 'flow':
            return (
              <div key={index} className="flow-box">
                <h4 className="flow-title">{block.title}</h4>
                <div className="flow-steps">
                  {block.steps.map((step, sIdx) => (
                    <div key={sIdx} className="flow-step-row">
                      <span className="flow-step-index">{sIdx + 1}</span>
                      <div>
                        <div className="flow-step-label">{step.label}</div>
                        <div className="flow-step-detail">{step.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
        }
      })}
    </>
  );
}
