// Exercises the actual interaction loop a user goes through: load
// history, type a question, send it, see the answer with its source
// chips appear. Mocks only the network layer (apiClient) — everything
// else (ChatWindow, MessageBubble, SourceChip) is the real component
// tree, so this catches real rendering/state bugs that `npm run build`
// (a bundler check, not a runtime check) can't.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ChatWindow from "./ChatWindow.jsx";
import apiClient from "../api/client.js";

vi.mock("../api/client.js", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

describe("ChatWindow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads and displays existing message history", async () => {
    apiClient.get.mockResolvedValueOnce({
      data: {
        messages: [
          { id: "1", role: "user", content: "What is this about?", sources: [] },
          {
            id: "2",
            role: "assistant",
            content: "It's about RAG pipelines.",
            sources: [{ page: 2, snippet: "Retrieval-augmented generation..." }],
          },
        ],
      },
    });

    render(<ChatWindow documentId="doc123" />);

    expect(await screen.findByText("What is this about?")).toBeInTheDocument();
    expect(screen.getByText("It's about RAG pipelines.")).toBeInTheDocument();
    expect(screen.getByText("Page 2")).toBeInTheDocument();
    expect(apiClient.get).toHaveBeenCalledWith("/documents/doc123/messages");
  });

  it("shows the empty state when there's no history", async () => {
    apiClient.get.mockResolvedValueOnce({ data: { messages: [] } });
    render(<ChatWindow documentId="doc123" />);
    expect(
      await screen.findByText("Ask a question about this document to get started.")
    ).toBeInTheDocument();
  });

  it("sends a question and displays the grounded answer with sources", async () => {
    apiClient.get.mockResolvedValueOnce({ data: { messages: [] } });
    apiClient.post.mockResolvedValueOnce({
      data: {
        answer: "The chunk size is about 800 characters.",
        sources: [{ page: 5, snippet: "Target chunk size is 800 characters..." }],
      },
    });

    render(<ChatWindow documentId="doc123" />);
    await screen.findByText("Ask a question about this document to get started.");

    const input = screen.getByPlaceholderText("Ask a question about this document…");
    fireEvent.change(input, { target: { value: "What is the chunk size?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    // Optimistic user message appears immediately.
    expect(screen.getByText("What is the chunk size?")).toBeInTheDocument();
    // Input clears right away.
    expect(input.value).toBe("");

    // Assistant answer appears once the request resolves.
    expect(
      await screen.findByText("The chunk size is about 800 characters.")
    ).toBeInTheDocument();
    expect(screen.getByText("Page 5")).toBeInTheDocument();

    expect(apiClient.post).toHaveBeenCalledWith("/documents/doc123/chat", {
      question: "What is the chunk size?",
    });
  });

  it("expands a source chip to reveal its snippet on click", async () => {
    apiClient.get.mockResolvedValueOnce({
      data: {
        messages: [
          {
            id: "1",
            role: "assistant",
            content: "Here's the answer.",
            sources: [{ page: 3, snippet: "The exact retrieved snippet text." }],
          },
        ],
      },
    });

    render(<ChatWindow documentId="doc123" />);
    const chip = await screen.findByText("Page 3");

    expect(screen.queryByText("The exact retrieved snippet text.")).not.toBeInTheDocument();
    fireEvent.click(chip);
    expect(screen.getByText("The exact retrieved snippet text.")).toBeInTheDocument();
  });

  it("rolls back the optimistic message and shows an error if the request fails", async () => {
    apiClient.get.mockResolvedValueOnce({ data: { messages: [] } });
    apiClient.post.mockRejectedValueOnce({
      response: { data: { error: "This document is still processing." } },
    });

    render(<ChatWindow documentId="doc123" />);
    await screen.findByText("Ask a question about this document to get started.");

    const input = screen.getByPlaceholderText("Ask a question about this document…");
    fireEvent.change(input, { target: { value: "Will this fail?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(screen.getByText("This document is still processing.")).toBeInTheDocument()
    );
    // The optimistic user message should have been rolled back...
    expect(screen.queryByText("Will this fail?")).not.toBeInTheDocument();
    // ...and the question restored to the input so the user can retry.
    expect(input.value).toBe("Will this fail?");
  });
});
