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
    await page.getByLabel("Zona *: sin elegir").click();
    await page.getByLabel("Buscar zona").fill("paler");
    await page.getByText("Palermo", { exact: true }).click();
    await expect(page.getByLabel("Zona *: Palermo, CABA")).toBeVisible();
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

test.describe("Avisos, tránsitos y edad", () => {
  test("el adoptante activa avisos para su zona", async ({ page }) => {
    const calls = await mockSupabase(page, "user");
    await login(page);
    await page.getByLabel("Avisos de michis nuevos").click();
    await expect(page.getByText("Avisame de michis nuevos")).toBeVisible();
    await page.getByRole("checkbox", { name: "+ CABA" }).click();
    await page.getByText("Adoptar", { exact: true }).click();
    await page.getByText("Solo los urgentes").click();
    await expect(page.getByText("CABA · adopción · solo urgentes")).toBeVisible();
    await page.getByText("Activar avisos").click();
    await expect(page.getByText("¡Listo! Te vamos a avisar")).toBeVisible();
    const saved = calls.find((c) => c.url.includes("/cat_alerts"));
    expect(JSON.parse(saved!.body)).toMatchObject({ zones: ["CABA"], looking_for: "adopcion", only_urgent: true, active: true });
  });

  test("el adoptante se ofrece como tránsito", async ({ page }) => {
    const calls = await mockSupabase(page, "user");
    await login(page);
    await page.getByLabel("Ofrecerme como tránsito").click();
    await expect(page.getByText("Tu teléfono no")).toBeVisible();
    await page.getByText("2", { exact: true }).click();
    await page.getByRole("checkbox", { name: "🍼 Bebés" }).click();
    await page.getByText("Ofrecerme", { exact: true }).click();
    await expect(page.getByText("¡Gracias! Ya figurás como hogar de tránsito")).toBeVisible();
    const saved = calls.find((c) => c.url.includes("/foster_homes"));
    expect(JSON.parse(saved!.body)).toMatchObject({ capacity: 2, kittens: true, active: true });
  });

  test("el refugio le pide tránsito a alguien para un michi urgente", async ({ page }) => {
    const calls = await mockSupabase(page, "shelter");
    await login(page);
    await expect(page.getByText("Hay 1 hogar de tránsito disponible. ¿Le pedimos ayuda para Pimienta?")).toBeVisible();
    await page.getByText("Tránsitos", { exact: true }).click();
    await expect(page.getByText("Dani")).toBeVisible();
    await expect(page.getByText("2 michis · Algunos meses")).toBeVisible();
    await page.getByText("Pedirle tránsito").click();
    await page.getByText("Pedir tránsito para Pimienta 🔥").click();
    await expect(page.getByText("✓ Pedido enviado para Pimienta")).toBeVisible();
    const sent = calls.find((c) => c.url.includes("/rpc/invite_foster"));
    expect(JSON.parse(sent!.body)).toEqual({ p_user: "f1", p_cat: "c1" });
  });

  test("la edad se ve en años y meses", async ({ page }) => {
    await mockSupabase(page, "user");
    await login(page);
    await expect(page.getByText(/3 años y 2 meses/).first()).toBeVisible();
  });

  test("la campanita muestra avisos de cualquier tipo sin romperse", async ({ page }) => {
    await mockSupabase(page, "user");
    await login(page);
    await page.goto("notifications");
    await expect(page.getByText("Nuevo michi urgente: Pimienta")).toBeVisible();
    await expect(page.getByText("Vale se sumó al equipo")).toBeVisible();
    await expect(page.getByText("Algo que la app todavía no conoce")).toBeVisible();
    await page.getByText("Nuevo michi urgente: Pimienta").click();
    await expect(page).toHaveURL(/\/user\/cat\/c1/);
  });
});

test.describe("Zonas, WhatsApp y notificaciones push", () => {
  test("en los avisos se puede sumar un barrio con el buscador", async ({ page }) => {
    const calls = await mockSupabase(page, "user");
    await login(page);
    await page.goto("avisos");
    await page.getByRole("checkbox", { name: "Buscar barrio o partido" }).click();
    await page.getByLabel("Buscar zona").fill("quilmes");
    await page.getByText("Quilmes", { exact: true }).click();
    await page.getByRole("checkbox", { name: "+ GBA Norte" }).click();
    await page.getByText("Activar avisos").click();
    await expect(page.getByText("¡Listo! Te vamos a avisar")).toBeVisible();
    const saved = JSON.parse(calls.find((c) => c.url.includes("/cat_alerts"))!.body);
    expect(saved.zones).toEqual(["Quilmes, GBA Sur", "GBA Norte"]);
  });

  test("la ficha pública se comparte por WhatsApp con texto y link", async ({ page, context }) => {
    await mockSupabase(page, "anon");
    await context.route("https://wa.me/**", (r) => r.fulfill({ status: 200, body: "ok" }));
    await page.goto("michi/c1");
    const popup = page.waitForEvent("popup");
    await page.getByLabel("Compartir a Pimienta por WhatsApp").click();
    const url = decodeURIComponent((await popup).url());
    expect(url).toContain("https://wa.me/?text=");
    expect(url).toContain("¡URGENTE! Pimienta busca un tránsito");
    expect(url).toContain("/MichiCare/michi/c1");
  });

  test("se activan las notificaciones push en este celu", async ({ page }) => {
    // El navegador de prueba no tiene push real (y en GitHub ni siquiera trae la función): simulamos
    // el permiso, el service worker y el servicio de push.
    await page.addInitScript(() => {
      const fake = {
        endpoint: "https://push.example.com/celu-de-prueba",
        toJSON: () => ({ keys: { p256dh: "clave-publica", auth: "secreto" } }),
        unsubscribe: async () => true,
      };
      let subscribed = false;
      const pushManager = {
        getSubscription: async () => (subscribed ? fake : null),
        subscribe: async () => {
          subscribed = true;
          return fake;
        },
      };
      let permission = "default";
      const FakeNotification = {
        get permission() {
          return permission;
        },
        requestPermission: async () => (permission = "granted"),
      };
      Object.defineProperty(window, "Notification", { value: FakeNotification, configurable: true });
      Object.defineProperty(window, "PushManager", { value: function PushManager() {}, configurable: true });
      if (navigator.serviceWorker)
        Object.defineProperty(navigator.serviceWorker, "ready", { value: Promise.resolve({ pushManager }), configurable: true });
    });
    const calls = await mockSupabase(page, "user");
    await login(page);
    await page.goto("profile");
    await page.getByText("Activar en este celu").click();
    await expect(page.getByText("Notificaciones activadas ✓")).toBeVisible();
    const saved = calls.find((c) => c.url.includes("/rpc/save_push_subscription"));
    expect(JSON.parse(saved!.body)).toEqual({ p_endpoint: "https://push.example.com/celu-de-prueba", p_p256dh: "clave-publica", p_auth: "secreto" });
  });
});

test("el ingreso manda la verificación anti-robots", async ({ page }) => {
  const calls = await mockSupabase(page, "user");
  await login(page);
  await expect(page.getByText("Hola 👋")).toBeVisible();
  const token = calls.find((c) => c.url.includes("/auth/v1/token"));
  expect(JSON.parse(token!.body).gotrue_meta_security).toEqual({ captcha_token: "token-de-prueba" });
});
