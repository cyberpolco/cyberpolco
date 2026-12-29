import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import ListFilter, { FilterItem } from "./ListFilter";

it("shows the search box on an empty list, without saying nothing matches", () => {
  const html = renderToStaticMarkup(h(ListFilter, { items: [], placeholder: "Search", children: "No jobs yet." }));
  expect(html).toContain('type="search"');
  expect(html).toContain("No jobs yet.");
  expect(html).not.toContain("Nothing matches");
});

it("opens on the initial filter, hiding the rest without removing it", () => {
  const items = [
    { id: "1", text: "Grace", tags: { status: "completed" } },
    { id: "2", text: "Paul", tags: { status: "failed" } },
  ];
  const selects = [{ key: "status", all: "All", options: [{ value: "completed", label: "Received" }], initial: "completed" }];
  const rows = items.map((i) => h(FilterItem, { id: i.id, key: i.id, as: "div" as const, children: i.text }));
  const html = renderToStaticMarkup(h(ListFilter, { items, selects, placeholder: "Search", children: rows }));
  expect(html).toContain("<div>Grace</div>");
  expect(html).toContain('<div hidden="">Paul</div>');
  expect(html).toContain("1 of 2");
});
