import React from 'react';
import styles from './RightSidebarSuggestions.module.css';

/*
Reusable right sidebar suggestions component.
Props:
  sections: Array<{
    key: string;                // unique key
    title: string;              // section header
    items: any[];               // data array
    emptyText?: string;         // message when no items
    avatar?: (item) => string;  // 1-2 char text or element for circle avatar
    lines?: (item) => {         // optional content lines
       primary: string;         // bold/main line
       secondary?: string;      // small/metadata line
    };
    onMore?: () => void;        // handler for "More" button (optional)
    moreVisible?: boolean;      // override: force show/hide more button
    moreText?: string;          // custom label for the More button (default: 'More')
  }>
*/
export default function RightSidebarSuggestions({ sections = [], containerClassName, cardClassName, listClassName }) {
  return (
    <div className={containerClassName || styles.wrapper}>
      {sections.map((sec) => {
        const items = Array.isArray(sec.items) ? sec.items : [];
        const showMore = typeof sec.moreVisible === 'boolean' ? sec.moreVisible : items.length > 0;
        const moreLabel = sec.moreText || 'More';
        return (
          <div className={cardClassName || styles.card} key={sec.key}>
            <h3>{sec.title}</h3>
            <div className={listClassName || styles.list}>
              {items.length === 0 && (
                <div className={styles.empty}>{sec.emptyText || 'No data'}</div>
              )}
              {items.map((it) => {
                const avatar = sec.avatar ? sec.avatar(it) : '?';
                const { primary, secondary } = sec.lines ? sec.lines(it) : { primary: String(it) };
                return (
                  <div key={(it.id || it._id || primary) + Math.random()} className={styles.item}>
                    <div className={styles.avatar}>{avatar}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{primary}</div>
                      {secondary && (
                        <div style={{ fontSize: '0.7rem', opacity: 0.7 }}>{secondary}</div>
                      )}
                    </div>
                  </div>
                );
              })}
              {showMore && sec.onMore && (
                <button
                  type="button"
                  className={styles.moreBtn}
                  onClick={sec.onMore}
                >
                  {moreLabel}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
