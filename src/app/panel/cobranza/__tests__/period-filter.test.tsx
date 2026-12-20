import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PeriodFilter } from "@/app/panel/cobranza/period-filter";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("PeriodFilter", () => {
  beforeEach(() => {
    pushMock.mockReset();
  });

  it("renderiza el selector con periodo seleccionado y navega al cambiar", async () => {
    render(
      <PeriodFilter
        periodos={[
          { id: "p1", anio: 2026, mes: 1, estado: "cerrado", observacion: null },
          { id: "p2", anio: 2026, mes: 2, estado: "abierto", observacion: null },
        ]}
        selectedPeriodoId="p1"
      />,
    );

    const select = screen.getByRole("combobox", { name: "Periodo" });
    expect(select).toBeInTheDocument();

    fireEvent.mouseDown(select);
    const opcion = await screen.findByRole("option", { name: /Febrero 2026/ });
    fireEvent.click(opcion);

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/panel/cobranza?periodo=p2");
    });
  });

  it("deshabilita el selector cuando no hay periodos", () => {
    render(<PeriodFilter periodos={[]} selectedPeriodoId="" />);
    expect(screen.getByRole("combobox", { name: "Periodo" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});
