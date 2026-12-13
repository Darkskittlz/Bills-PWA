const DEFAULT_URL =
  "https://script.google.com/macros/s/AKfycbzk18E9kNe0Zc5VJloP1y4Ml3O9lxpFp9gpY7mQMpDRM5G_ktaJV8e-zVqDFnDOYw/exec";

export const handler = async () => {
  const targetUrl = (process.env.VITE_BILLS_API_URL || DEFAULT_URL).trim();
  const cleanUrl = /^https?:\/\//i.test(targetUrl)
    ? targetUrl
    : `https://${targetUrl.replace(/^\/+/, "")}`;

  try {
    const sep = cleanUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${cleanUrl}${sep}t=${Date.now()}`);
    const text = await res.text();

    return {
      statusCode: res.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
      body: text,
    };
  } catch (err) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: "Failed to reach bills hub",
        details: String(err),
      }),
    };
  }
};
