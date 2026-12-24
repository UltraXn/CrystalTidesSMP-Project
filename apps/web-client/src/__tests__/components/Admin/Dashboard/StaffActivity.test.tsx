import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/utils/test-utils";
import StaffActivity, {
  StaffMember,
} from "@/components/Admin/Dashboard/StaffActivity";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback || key,
  }),
}));

vi.mock("@/components/UI/MinecraftAvatar", () => ({
  default: ({ alt }: { alt: string }) => (
    <img
      data-testid="mc-avatar"
      alt={alt}
      src="https://example.com/avatar.png"
    />
  ),
}));

describe("StaffActivity", () => {
  const sampleStaff: StaffMember[] = [
    {
      username: "AlexDev",
      avatar: "https://example.com/alex.png",
      role: "Developer",
      login_time: Date.now() - 3600000 * 2, // 2 hours ago
      mc_status: "online",
      discord_status: "online",
    },
    {
      username: "SarahMod",
      avatar: "https://example.com/sarah.png",
      role: "Moderator",
      login_time: null,
      mc_status: "offline",
      discord_status: "dnd",
    },
  ];

  it("renders offline message when server is offline and no staff are online", () => {
    // Arrange & Act
    renderWithProviders(
      <StaffActivity staff={{ state: "ready", value: [] }} serverOnline={false} />,
    );

    // Assert
    expect(
      screen.getByText("admin.dashboard.staff.offline_msg"),
    ).toBeInTheDocument();
  });

  it("renders no staff message when server is online but staff list is empty", () => {
    // Arrange & Act
    renderWithProviders(
      <StaffActivity staff={{ state: "ready", value: [] }} serverOnline={true} />,
    );

    // Assert
    expect(
      screen.getByText("admin.dashboard.staff.no_staff"),
    ).toBeInTheDocument();
  });

  it.each([
    ["unavailable", "admin.dashboard.staff.unavailable"],
    ["error", "admin.dashboard.staff.load_error"],
  ] as const)("does not say that nobody is connected when the reading is %s", (state, text) => {
    // Arrange & Act
    renderWithProviders(<StaffActivity staff={{ state }} serverOnline={false} />);

    // Assert
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText("admin.dashboard.staff.no_staff")).not.toBeInTheDocument();
    expect(screen.queryByText("admin.dashboard.staff.offline_msg")).not.toBeInTheDocument();
  });

  it("renders online staff count badge and staff members when staff are present", () => {
    // Arrange & Act
    renderWithProviders(
      <StaffActivity staff={{ state: "ready", value: sampleStaff }} serverOnline={true} />,
    );

    // Assert
    expect(screen.getByText("{{count}} en línea")).toBeInTheDocument();
    expect(screen.getByText("AlexDev")).toBeInTheDocument();
    expect(screen.getByText("SarahMod")).toBeInTheDocument();
    expect(screen.getByText("Jugando")).toBeInTheDocument();
    expect(screen.getByText("admin.dashboard.staff.dnd_status")).toBeInTheDocument();
  });

  it("renders session duration when login_time is present and mc_status is online", () => {
    // Arrange & Act
    renderWithProviders(
      <StaffActivity staff={{ state: "ready", value: sampleStaff }} serverOnline={true} />,
    );

    // Assert: 2 hours ago -> should contain "2h"
    expect(screen.getByText(/2h/)).toBeInTheDocument();
  });
});
