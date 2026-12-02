import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/panel",
  "/profil",
  "/finans",
  "/hava-durumu",
  "/spor",
  "/kesfet",
  "/yapilacaklar",
  "/nobet",
  "/bilgisayar",
  "/hakkinda",
  "/bildirimler",
];

const DISABLED_AUTH_PATHS = ["/kayit", "/sifremi-unuttum"];

function hasSupabaseAuthCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (c) =>
        c.name.startsWith("sb-") &&
        c.name.includes("-auth-token") &&
        c.value.length > 10
    );
}

export async function updateSupabaseSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (DISABLED_AUTH_PATHS.includes(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/giris";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  // Sıfır ağ gecikmesi (0ms): Oturum çerezi varlığı anında kontrol edilir.
  // Gerçek veri güvenliği PostgreSQL Row-Level Security (RLS) ve JWT ile sağlanır.
  const loggedIn = hasSupabaseAuthCookie(request);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !loggedIn) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/giris";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/giris" && loggedIn) {
    const panelUrl = request.nextUrl.clone();
    panelUrl.pathname = "/panel";
    panelUrl.search = "";
    return NextResponse.redirect(panelUrl);
  }

  return NextResponse.next({ request });
}
