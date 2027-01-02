import React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { MovieTitle } from "../types";

export function VirtualizedTitleList({
  items,
  totalTitles,
  catalogLoading,
  onSelect,
  className = "title-list",
  maxHeight = 280,
  rowHeight = 38,
  buttonStyle,
  preventBlurOnMouseDown = false,
}: {
  items: MovieTitle[];
  totalTitles: number;
  catalogLoading: boolean;
  onSelect: (item: MovieTitle) => void;
  className?: string;
  maxHeight?: number;
  rowHeight?: number;
  buttonStyle?: React.CSSProperties;
  preventBlurOnMouseDown?: boolean;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 6,
    initialRect: { width: 320, height: maxHeight },
    observeElementRect: (instance, cb) => {
      const el = instance.scrollElement;
      if (!el) return;
      const emit = () => {
        const rect = el.getBoundingClientRect();
        cb({
          width: rect.width || 320,
          height: rect.height || maxHeight,
        });
      };
      emit();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(emit);
      observer.observe(el);
      return () => observer.disconnect();
    },
  });

  if (items.length === 0) {
    return (
      <div className={className} style={{ maxHeight: `${maxHeight}px` }}>
        {totalTitles === 0 && catalogLoading ? (
          <span className="quiet-line">Loading movie catalog...</span>
        ) : totalTitles > 0 ? (
          <span className="quiet-line">No title match. Try AI search mode.</span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className={className}
      style={{ maxHeight: `${maxHeight}px`, overflowY: "auto" }}
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const item = items[virtualRow.index];
          return (
            <button
              type="button"
              key={`${item.id}-${item.title}`}
              data-index={virtualRow.index}
              onMouseDown={preventBlurOnMouseDown ? (event) => event.preventDefault() : undefined}
              onClick={() => onSelect(item)}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: `${rowHeight}px`,
                transform: `translateY(${virtualRow.start}px)`,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                textAlign: "left",
                ...buttonStyle,
              }}
            >
              {item.title}
            </button>
          );
        })}
      </div>
    </div>
  );
}
