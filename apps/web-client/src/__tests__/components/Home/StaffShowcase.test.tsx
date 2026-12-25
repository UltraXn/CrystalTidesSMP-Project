import { afterEach, describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import StaffShowcase from "@/components/Home/StaffShowcase";
import { renderWithProviders } from "@/utils/test-utils";

describe("StaffShowcase", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const sampleStaff = [
    {
      id: "killu",
      name: "KillubysmaliVT",
      role: "Killuwu",
      color: "#00637c",
      image: "/skins/killu.png",
      mc_nickname: "KillubysmaliVT",
      description: "Creadora, streamer y líder comunitaria.",
      socials: { twitter: "KilluBysmali", discord: "killubysmalivt" },
    },
    {
      id: "nero",
      name: "Neroferno ultranix",
      role: "Neroferno",
      color: "#ff00b7",
      image: "/skins/nero.png",
      mc_nickname: "Neroferno",
      description: "Co-fundador y desarrollador Lead.",
      socials: { twitter: "Neroferno", discord: "neroferno" },
    },
  ];

  it("renders the staff team section title and mocked staff members", () => {
    renderWithProviders(<StaffShowcase mockStaff={sampleStaff} />);

    expect(
      screen.getByRole("heading", { level: 2, name: /Nuestro Equipo/i })
    ).toBeInTheDocument();

    expect(screen.getByText("KillubysmaliVT")).toBeInTheDocument();
    expect(screen.getByText("Neroferno ultranix")).toBeInTheDocument();
  });

  const showWithPresence = async (presence: unknown) => {
    vi.stubGlobal("fetch", async (url: string) => {
      const body = url.includes("/server/staff") ? presence : { staff_cards: sampleStaff };
      return new Response(JSON.stringify(body));
    });
    renderWithProviders(<StaffShowcase />);
    await screen.findByText("Neroferno ultranix");
  };

  it("marks who the presence source says is playing", async () => {
    await showWithPresence({
      success: true,
      data: {
        members: [
          {
            username: "NEROFERNO",
            avatar: "Neroferno",
            role: "owner",
            login_time: null,
            mc_status: "online",
            discord_status: "dnd",
          },
        ],
      },
    });

    expect(await screen.findAllByTitle("Jugando en Minecraft")).toHaveLength(1);
    expect(screen.getByTitle("Discord: DND")).toBeInTheDocument();
  });

  it("shows everybody away when the source says that nobody is connected", async () => {
    await showWithPresence({ success: true, data: { members: [] } });

    expect(await screen.findAllByTitle("Discord: OFFLINE")).toHaveLength(sampleStaff.length);
  });

  it("does not call anybody offline when nothing measures it", async () => {
    const answers: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      const isPresence = url.includes("/server/staff");
      if (isPresence) answers.push(url);
      return new Response(
        JSON.stringify(
          isPresence ? { success: true, data: { members: null } } : { staff_cards: sampleStaff },
        ),
      );
    });
    renderWithProviders(<StaffShowcase />);

    expect(await screen.findByText("Neroferno ultranix")).toBeInTheDocument();
    expect(answers).toHaveLength(1);
    expect(screen.queryByTitle(/^Discord: /)).not.toBeInTheDocument();
  });

  it("renders staff roles and descriptions", () => {
    renderWithProviders(<StaffShowcase mockStaff={sampleStaff} />);

    expect(
      screen.getByText("Creadora, streamer y líder comunitaria.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Co-fundador y desarrollador Lead.")
    ).toBeInTheDocument();
  });
});
