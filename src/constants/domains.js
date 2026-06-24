// Supported domains configuration
export const SUPPORTED_DOMAINS = {
  production: [
    "45.84.156.110",
  ],
  development: ["localhost", "127.0.0.1"],
};

// Check if current domain is supported
export function isSupportedDomain(hostname) {
  const allDomains = [
    ...SUPPORTED_DOMAINS.production,
    ...SUPPORTED_DOMAINS.development,
  ];

  return allDomains.some(
    (domain) => hostname === domain || hostname.includes(domain)
  );
}

// Get environment type based on hostname
export function getEnvironmentFromDomain(hostname) {
  if (
    SUPPORTED_DOMAINS.production.some(
      (domain) => hostname === domain || hostname.includes(domain)
    )
  ) {
    return "production";
  }

  if (
    SUPPORTED_DOMAINS.development.some(
      (domain) => hostname === domain || hostname.includes(domain)
    )
  ) {
    return "development";
  }

  return "unknown";
}

export default SUPPORTED_DOMAINS;
