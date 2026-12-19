import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "./LoginPage.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import apiClient from "../api/client.js";

vi.mock("../api/client.js", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  TOKEN_STORAGE_KEY: "docchat_token",
}));

function renderLoginPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // AuthProvider checks for an existing token on mount; there is none.
    apiClient.get.mockResolvedValue({ data: { user: null } });
  });

  it("renders email and password fields with accessible labels", async () => {
    renderLoginPage();
    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("requires email and password before submitting (native HTML validation)", async () => {
    renderLoginPage();
    const emailInput = await screen.findByLabelText("Email");
    const passwordInput = screen.getByLabelText("Password");
    expect(emailInput).toBeRequired();
    expect(passwordInput).toBeRequired();
    expect(emailInput).toHaveAttribute("type", "email");
  });

  it("submits credentials and calls the login API", async () => {
    apiClient.post.mockResolvedValueOnce({
      data: { token: "fake-token", user: { id: "1", email: "user@example.com" } },
    });

    renderLoginPage();
    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith("/auth/login", {
        email: "user@example.com",
        password: "password123",
      })
    );
  });

  it("shows the server's error message on failed login without crashing", async () => {
    apiClient.post.mockRejectedValueOnce({
      response: { data: { error: "Invalid email or password" } },
    });

    renderLoginPage();
    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrongpassword" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
    // The button should be re-enabled after a failed attempt so the user can retry.
    expect(screen.getByRole("button", { name: "Log in" })).not.toBeDisabled();
  });

  it("disables the submit button while the request is in flight", async () => {
    let resolveLogin;
    apiClient.post.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveLogin = resolve;
      })
    );

    renderLoginPage();
    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "user@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("button", { name: "Logging in…" })).toBeDisabled();

    await act(async () => {
      resolveLogin({ data: { token: "t", user: { id: "1", email: "user@example.com" } } });
      await Promise.resolve();
    });
  });
});
