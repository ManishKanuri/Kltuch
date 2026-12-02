import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { OPEN_ACCESS } from "@/lib/access";

// Refreshes the Supabase session cookie on every request and redirects
// unauthenticated users to /login. Mirrors @supabase/ssr's documented
// middleware pattern for the Next.js App Router.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Pages for people who aren't signed in: sign in, and ask for access.
  const isPublicPage = pathname.startsWith("/login") || pathname.startsWith("/request-access");

  // While sign-in is off, nobody is sent to /login, and its pages send people in.
  if (OPEN_ACCESS) {
    if (isPublicPage) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Without an account (an admin approves every one), only the public pages open.
  if (!user && !isPublicPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isPublicPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return response;
}

// Skips the sign-in redirect: the Google Sheet feed (it checks its own token),
// the dashboard's read of the sheet (the database's schedule calls it without
// signing in; it only reads the sheet) and "Forgot password?" (for people who
// can't sign in).
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/sheet-export|api/sheet-import|api/sheet-pull|api/forgot-password|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
