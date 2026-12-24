/** What super admins can edit at /admin/academy/certificates. */
export type CertificateSettings = {
  companyName: string;
  address: string;
  rccm: string;
  email: string;
  signatoryName: string;
  signatoryTitleFr: string;
  signatoryTitleEn: string;
};

// No signatory by default: certificates can't be issued until someone is named.
export const CERTIFICATE_SETTINGS_DEFAULTS: CertificateSettings = {
  companyName: "Cyber PolCo Ets",
  address: "17 Av/Belgique, C/Diulu, Mbujimayi, K-OR, RD Congo",
  rccm: "CD/MJM/RCCM/25-A-00430",
  email: "admin@cyberpolco.com",
  signatoryName: "",
  signatoryTitleFr: "",
  signatoryTitleEn: "",
};
