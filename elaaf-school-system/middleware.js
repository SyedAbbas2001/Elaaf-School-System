// import { withAuth } from "next-auth/middleware";

// export default withAuth({ pages: { signIn: "/portal/login" } });

// export const config = { matcher: ["/portal/dashboard/:path*"] };



import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";

const authMiddleware = withAuth({
  pages: {
    signIn: "/portal/login",
  },
});

export function middleware(request, event) {
  // Global maintenance mode
  if (process.env.MAINTENANCE_MODE === "true") {
    const html = `
     
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>503 - Server Under Maintenance</title>

    <style>
      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #111827;
        color: #ffffff;
        font-family: Arial, sans-serif;
        text-align: center;
        padding: 20px;
      }

      .container {
        max-width: 520px;
        width: 100%;
      }

      .icon {
        display: flex;
        justify-content: center;
        align-items: center;
        color: #f87171;
        margin-bottom: 28px;
      }

      h1 {
        font-size: 34px;
        margin-bottom: 12px;
        font-weight: 700;
        letter-spacing: 0.5px;
      }

      h2 {
        color: #f87171;
        font-size: 20px;
        font-weight: 500;
        margin-bottom: 18px;
      }

      p {
        color: #d1d5db;
        line-height: 1.7;
        font-size: 16px;
      }

      .status {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        margin-top: 22px;
        padding: 11px 20px;
        background: rgba(127, 29, 29, 0.35);
        color: #fecaca;
        border: 1px solid rgba(248, 113, 113, 0.3);
        border-radius: 30px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 1px;
      }

      .status-dot {
        width: 8px;
        height: 8px;
        background: #f87171;
        border-radius: 50%;
      }

      @media (max-width: 480px) {
        h1 {
          font-size: 27px;
        }

        h2 {
          font-size: 18px;
        }

        p {
          font-size: 14px;
        }
      }
    </style>
  </head>

  <body>
    <div class="container">

      <!-- Professional Server Icon -->
      <div class="icon">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="68"
          height="68"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <path d="M7 7h.01" />
          <path d="M7 17h.01" />
          <path d="M17 7h2" />
          <path d="M17 17h2" />
        </svg>
      </div>

      <h1>503 - SERVER DOWN</h1>

      <h2>Service Unavailable</h2>

      <p>
        Our server is currently unavailable due to maintenance.
        We are working to restore the service.
        Please try again later.
      </p>

      <div class="status">
        <span class="status-dot"></span>
        SERVER DOWN
      </div>

    </div>
  </body>
</html>

    `;

    return new NextResponse(html, {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Retry-After": "3600",
      },
    });
  }

  // Preserve existing dashboard authentication
  if (request.nextUrl.pathname.startsWith("/portal/dashboard")) {
    return authMiddleware(request, event);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|ttf)).*)",
  ],
};
