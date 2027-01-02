import { fireEvent, render, screen } from "@testing-library/react";
import { VirtualizedTitleList } from "../components/VirtualizedTitleList";
import type { MovieTitle } from "../types";

describe("VirtualizedTitleList", () => {
  it("shows loading and empty-match messages appropriately", () => {
    const { rerender } = render(
      <VirtualizedTitleList
        items={[]}
        totalTitles={0}
        catalogLoading={true}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("Loading movie catalog...")).toBeInTheDocument();

    rerender(
      <VirtualizedTitleList
        items={[]}
        totalTitles={500}
        catalogLoading={false}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("No title match. Try AI search mode.")).toBeInTheDocument();
  });

  it("virtualizes large title lists and invokes onSelect on click", () => {
    const onSelect = vi.fn();
    const items: MovieTitle[] = Array.from({ length: 1000 }, (_, i) => ({
      id: i + 1,
      title: `Film ${i + 1}`,
    }));

    const { container } = render(
      <VirtualizedTitleList
        items={items}
        totalTitles={1000}
        catalogLoading={false}
        onSelect={onSelect}
        maxHeight={200}
        rowHeight={40}
        preventBlurOnMouseDown={true}
      />,
    );

    const renderedButtons = container.querySelectorAll("button");
    expect(renderedButtons.length).toBeGreaterThan(0);
    expect(renderedButtons.length).toBeLessThan(30);

    fireEvent.mouseDown(renderedButtons[0]);
    fireEvent.click(renderedButtons[0]);
    expect(onSelect).toHaveBeenCalledWith({ id: 1, title: "Film 1" });
  });
});
