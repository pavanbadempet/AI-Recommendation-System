import React from "react";
import { render, screen } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  MetricTile,
} from "../components/ui";
import { cn } from "../lib/utils";

expect.extend(toHaveNoViolations as unknown as Parameters<typeof expect.extend>[0]);

describe("design system utilities and primitives", () => {
  it("merges conditional and conflicting Tailwind classes via cn", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("renders Button, Badge, Card, Input, and MetricTile with variants and refs", () => {
    const buttonRef = React.createRef<HTMLButtonElement>();
    const inputRef = React.createRef<HTMLInputElement>();

    render(
      <Card>
        <CardHeader>
          <CardTitle>Telemetry</CardTitle>
          <CardDescription>Live serving metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant="success">Live</Badge>
          <MetricTile label="Catalog" value="75,253" />
          <Input ref={inputRef} aria-label="Search titles" placeholder="Inception" />
          <Button ref={buttonRef} variant="primary" size="sm">
            Apply
          </Button>
        </CardContent>
      </Card>,
    );

    expect(buttonRef.current).toBeInstanceOf(HTMLButtonElement);
    expect(buttonRef.current).toHaveAttribute("type", "button");
    expect(inputRef.current).toBeInstanceOf(HTMLInputElement);
    expect(inputRef.current).toHaveAttribute("type", "text");
    expect(screen.getByText("Live")).toBeInTheDocument();
    expect(screen.getByText("75,253")).toBeInTheDocument();
    expect(screen.getByText("Live serving metrics")).toBeInTheDocument();
  });

  it("passes WCAG accessibility checks with jest-axe", async () => {
    const { container } = render(
      <Card>
        <CardHeader>
          <CardTitle>Cluster Health</CardTitle>
          <CardDescription>Pure-Rust serving node</CardDescription>
        </CardHeader>
        <CardContent>
          <Badge variant="accent">Apex</Badge>
          <Button variant="danger" disabled>
            Drain Node
          </Button>
        </CardContent>
      </Card>,
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
