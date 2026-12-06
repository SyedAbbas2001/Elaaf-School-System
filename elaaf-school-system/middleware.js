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
            * { box-sizing: border-box; }
            body {
              margin: 0;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              background: #111827;
              color: white;
              font-family: Arial, sans-serif;
              text-align: center;
              padding: 20px;
            }
            .container { max-width: 520px; }
            .icon { font-size: 65px; margin-bottom: 20px; }
            h1 { font-size: 34px; margin-bottom: 12px; }
            h2 { color: #f87171; font-size: 20px; }
            p {
              color: #d1d5db;
              line-height: 1.7;
              font-size: 16px;
            }
            .status {
              display: inline-block;
              margin-top: 18px;
              padding: 10px 18px;
              background: #7f1d1d;
              color: #fecaca;
              border-radius: 30px;
              font-size: 13px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="icon">🛠️</div>
            <h1>503 - Service Unavailable</h1>
            <h2>Server Temporarily Down</h2>
            <p>
              Our server is currently unavailable due to maintenance.
              We are working to restore the service.
              Please try again later.
            </p>
            <div class="status">SERVER UNDER MAINTENANCE</div>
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
