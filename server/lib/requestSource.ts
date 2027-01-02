import { isIP, SocketAddress } from 'node:net';

export type RequestOrigin = { address: string; forwarded: boolean };

function normalize(raw: string): string | undefined {
  const ip = raw.trim();
  if (ip.includes('%')) return;
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6) return;

  const v6 = new SocketAddress({ address: ip, family: 'ipv6' }).address;
  return v6.startsWith('::ffff:') && isIP(v6.slice(7)) === 4 ? v6.slice(7) : v6;
}

/**
 * Only a proxy named by the operator may speak for another hop. Ignore the
 * global Express trust-all setting and client-supplied IP override headers.
 */
export function resolveRequestSource(
  peer: string | undefined,
  forwardedFor: string | undefined,
  proxyIps = process.env.SEERR_REQUEST_PROXY_IPS ?? ''
): RequestOrigin | undefined {
  const address = peer && normalize(peer);
  if (!address) return;
  const trusted = new Set(proxyIps.split(',').map(normalize).filter(Boolean));
  if (!trusted.has(address)) return { address, forwarded: false };

  // A proxy without a trustworthy origin is not evidence of the user's IP.
  if (!forwardedFor || forwardedFor.length > 2048) return;
  const hops = forwardedFor.split(',');
  if (hops.length > 32) return;
  for (const hop of hops.reverse()) {
    const ip = normalize(hop);
    if (!ip) return;
    if (!trusted.has(ip)) return { address: ip, forwarded: true };
  }
}
