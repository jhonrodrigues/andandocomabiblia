export function GET() {
  const fingerprints = (process.env.ANDROID_APP_LINK_SHA256 ?? "").split(",").map((value) => value.trim()).filter((value) => /^(?:[\dA-F]{2}:){31}[\dA-F]{2}$/i.test(value));
  if (!fingerprints.length) return new Response(null, { status: 404 });
  return Response.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: "com.lagoinhaalphaville.andandocomabiblia", sha256_cert_fingerprints: fingerprints },
  }]);
}
