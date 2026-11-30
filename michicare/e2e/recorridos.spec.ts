// Recorridos principales de MichiCare. Si alguno falla, el PR queda en rojo.
import { expect, test } from "@playwright/test";
import { login, mockSupabase } from "./mock";

test.describe("Sin cuenta", () => {
  test.beforeEach(async ({ page }) => mockSupabase(page, "anon"));

  test("la bienvenida lleva al login", async ({ page }) => {
    await page.goto("");
    await expect(page.getByText("Bienvenidx a MichiCare")).toBeVisible();
    await page.getByText("Ya tengo cuenta").click();
    await expect(page.getByText("Iniciar sesión")).toBeVisible();
    await expect(page.getByText("¿Olvidaste tu contraseña?")).toBeVisible();
  });

  test("el registro exige aceptar términos y privacidad", async ({ page }) => {
    await page.goto("auth/register");
    await page.getByPlaceholder("Tu nombre").fill("Lucía");
    await page.getByPlaceholder("Ej: Palermo, CABA").fill("CABA");
    await page.getByPlaceholder("Ej: 11 2345 6789").fill("11 2345 6789");
    await page.getByPlaceholder("tu@email.com").fill("lucia@test.local");
    await page.getByPlaceholder("Mínimo 6 caracteres").fill("123456");
    await page.getByText("Crear cuenta", { exact: true }).last().click();
    await expect(page.getByText("tenés que aceptar los términos")).toBeVisible();
  });

  test("la ficha pública de un michi se ve sin cuenta", async ({ page }) => {
    await page.goto("michi/c1");
    await expect(page.getByText("Pimienta").first()).toBeVisible();
    await expect(page.getByText("Quiero darle tránsito a Pimienta")).toBeVisible();
    await expect(page.getByText("Denunciar esta publicación")).toBeVisible();
  });

  test("las páginas legales existen", async ({ page }) => {
    await page.goto("privacidad");
    await expect(page.getByText("Política de privacidad")).toBeVisible();
    await expect(page.getByText("Ley 25.326").first()).toBeVisible();
  });
});

test.describe("Refugio", () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabase(page, "shelter");
    await login(page);
  });

  test("el panel muestra el refugio, accesos y visitas", async ({ page }) => {
    await expect(page.getByText("Patitas Felices").first()).toBeVisible();
    for (const a of ["Nuevo michi", "Solicitudes", "Mi página", "Equipo"]) await expect(page.getByText(a, { exact: true })).toBeVisible();
    await expect(page.getByText("45 visitas esta semana")).toBeVisible();
  });

  test("genera la historia de Instagram", async ({ page }) => {
    await page.goto("story/c1");
    const download = page.waitForEvent("download");
    await page.getByText("Compartir en historia").click();
    expect((await download).suggestedFilename()).toBe("michicare-pimienta.png");
  });

  test("genera la tarjeta con QR", async ({ page }) => {
    await page.goto("tarjeta/c1");
    const download = page.waitForEvent("download");
    await page.getByText("Descargar imagen").click();
    expect((await download).suggestedFilename()).toBe("tarjeta-pimienta.png");
  });
});

test.describe("Adoptante", () => {
  test.beforeEach(async ({ page }) => {
    await mockSupabase(page, "user");
    await login(page);
  });

  test("ve los michis ordenados por urgencia", async ({ page }) => {
    await expect(page.getByText("Hola 👋")).toBeVisible();
    const names = await page.getByText(/^(Pimienta|Tom)$/).allTextContents();
    expect(names[0]).toBe("Pimienta"); // la urgente primero
  });

  test("no puede postularse sin aceptar el compromiso", async ({ page }) => {
    await page.goto("user/request/c2?type=adopcion");
    await page.getByPlaceholder(/Contá sobre vos/).fill("Tengo un patio enorme y mucho amor para dar");
    await page.getByText("Enviar solicitud").click();
    await expect(page.getByText("tenés que aceptar todos los compromisos")).toBeVisible();
    const boxes = page.getByRole("checkbox");
    const total = await boxes.count();
    expect(total).toBeGreaterThan(3);
    for (let i = 0; i < total; i++) await boxes.nth(i).click();
    await expect(page.getByText("✓ Aceptaste todos los compromisos")).toBeVisible();
  });

  test("no entra al panel de administración", async ({ page }) => {
    await page.goto("admin");
    await expect(page.getByText("solo para el equipo de MichiCare")).toBeVisible();
  });

  test("no entra al panel del refugio", async ({ page }) => {
    await page.goto("shelter");
    await expect(page).toHaveURL(/\/user/);
  });
});
