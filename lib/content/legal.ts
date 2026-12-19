// Public legal pages (/privacy, /refunds, /terms), rendered by
// components/legal/LegalDocument.tsx. A section has a paragraph, a bullet
// list, or both (paragraph first). Refund rules were decided by the company
// on 2026-12-19 — change them only on its instruction.
export type LegalSection = { heading: string; body?: string; items?: string[] };
export type LegalDocumentContent = {
  title: string;
  lastUpdated: string;
  intro?: string;
  sections: LegalSection[];
  regulatoryNote?: string;
};

const CONTACT = "info@cyberpolco.com";
// Refund requests go to a separate mailbox (company decision, 2026-12-19).
const REFUND_CONTACT = "admin@cyberpolco.com";

export const legalContent = {
  privacy: {
    fr: {
      title: "Politique de confidentialité",
      lastUpdated: "décembre 2026",
      intro:
        "Cyber PolCo (« nous ») respecte votre vie privée. Cette politique explique quelles données personnelles nous collectons via cyberpolco.com, l'espace client et la Cyber PolCo Academy, pourquoi, avec qui elles sont partagées et quels sont vos droits.",
      sections: [
        {
          heading: "1. Qui sommes-nous",
          body: `Cyber PolCo Ets, entreprise enregistrée à Mbujimayi, en République Démocratique du Congo, avec une présence en Namibie, est responsable du traitement des données décrites ici. Contact : ${CONTACT}.`,
        },
        {
          heading: "2. Données que nous collectons",
          items: [
            "Formulaire « Contactez-nous » : nom, entreprise, poste, adresse e-mail, sujet et message. Une copie de votre message est envoyée par e-mail à nos boîtes de réception (info@cyberpolco.com et cyberpolco@gmail.com) afin que notre équipe puisse vous répondre.",
            "Candidatures : nom, coordonnées, CV et message de motivation.",
            "Inscription et apprentissage à l'Academy : nom, e-mail, téléphone, cours choisis ; pour certains cours, comme l'anglais : niveau, objectif, langues parlées, horaire préféré, tranche d'âge, occupation, ville, comment vous nous avez connus et, pour les mineurs, le nom, le téléphone et l'accord d'un parent ou tuteur. Pendant la formation : réponses aux quiz, progression, notes et certificats.",
            "Parrainage : si vous vous inscrivez avec le code d'un ami, nous enregistrons le lien entre vos deux comptes afin d'appliquer la réduction de parrainage.",
            "Clients Starlink : nom, e-mail, téléphone, sites d'installation (nom, type d'abonnement, matériel, statut d'installation, dates de renouvellement) et historique des demandes d'assistance.",
            "Comptes : identifiant de connexion, mot de passe (enregistré uniquement sous forme chiffrée irréversible, jamais en clair), numéro de téléphone et demandes de réinitialisation du mot de passe.",
            "Paiements : numéro mobile money, opérateur, montant, devise, statut et référence de la transaction, et reçus. Nous ne recevons jamais votre code PIN mobile money.",
            "Automatiquement : adresse IP et type de navigateur, utilisés pour la sécurité et la protection contre les abus, ainsi que des statistiques de visite anonymes et agrégées.",
          ],
        },
        {
          heading: "3. Pourquoi nous les utilisons",
          items: [
            "Répondre à vos demandes concernant nos services.",
            "Évaluer les candidatures.",
            "Gérer les inscriptions à l'Academy, former les groupes, adapter les cours, corriger les évaluations, délivrer les certificats et contacter le parent ou tuteur d'un mineur.",
            "Fournir et suivre les abonnements Starlink, y compris les rappels de renouvellement et l'assistance.",
            "Encaisser les paiements, émettre les reçus et traiter les remboursements.",
            "Vous envoyer des e-mails liés à votre compte (accusés de réception, identifiants, reçus, rappels).",
            "Assurer la sécurité et l'intégrité de nos systèmes et respecter nos obligations légales et comptables.",
          ],
          body: "Nous ne faisons pas de prospection commerciale avec vos données sans votre accord et nous ne prenons aucune décision vous concernant de manière entièrement automatisée.",
        },
        {
          heading: "4. Paiements en ligne via pawaPay",
          body: "Les paiements en ligne (frais d'inscription et de cours de l'Academy, abonnements Starlink) sont traités par mobile money via notre prestataire de paiement pawaPay. Lorsque vous payez, nous transmettons à pawaPay votre numéro de téléphone, le montant, la devise et une référence de transaction ; pawaPay identifie votre opérateur et transmet la demande à celui-ci, qui vous demande de confirmer le paiement avec votre code PIN sur votre téléphone. Nous recevons ensuite le résultat (réussi ou échoué) afin de confirmer votre paiement et d'émettre votre reçu. Les remboursements approuvés sont renvoyés au même numéro par la même voie. pawaPay et votre opérateur traitent ces données conformément à leurs propres politiques de confidentialité et aux règles applicables aux services financiers.",
        },
        {
          heading: "5. Nos prestataires techniques",
          body: "Nous ne vendons aucune donnée personnelle. Nous faisons appel aux prestataires suivants, uniquement pour faire fonctionner nos services et dans la limite de ce qui leur est nécessaire :",
          items: [
            "pawaPay — traitement des paiements et remboursements mobile money.",
            "Vercel — hébergement du site, stockage des fichiers (CV, reçus, supports de cours, photos) et statistiques de visite anonymes, sans cookies.",
            "Neon — base de données.",
            "Resend — envoi des e-mails.",
            "Cloudflare Turnstile — vérification anti-robot sur nos formulaires.",
            "Upstash — limitation du nombre de requêtes (traite votre adresse IP pour bloquer les abus).",
            "Google (Gemini) — propose une note pour certaines réponses rédigées aux quiz de l'Academy ; la réponse est envoyée sans votre nom ni vos coordonnées, et un enseignant valide ou corrige toujours la note.",
            "Microsoft (visionneuse Office en ligne) — affiche certains supports de cours dans votre navigateur.",
          ],
        },
        {
          heading: "6. Transferts internationaux",
          body: "Certains de ces prestataires stockent ou traitent des données hors de la RDC et de la Namibie (par exemple aux États-Unis ou dans l'Union européenne). Nous choisissons des prestataires reconnus qui appliquent des mesures de sécurité et de confidentialité adaptées.",
        },
        {
          heading: "7. Qui peut voir vos données chez Cyber PolCo",
          body: "L'accès est limité selon le rôle de chacun. Les enseignants voient les coordonnées, la progression et les réponses utiles à leurs cours (niveau, objectif, langues, horaire, tranche d'âge) ; les autres réponses sont réservées aux administrateurs. Les techniciens voient les informations des clients Starlink qu'ils suivent. Les candidatures ne sont visibles que par l'équipe de recrutement et les administrateurs.",
        },
        {
          heading: "8. Cookies",
          body: "Nous utilisons uniquement des cookies nécessaires : un cookie de session lorsque vous êtes connecté à votre espace, et un cookie qui mémorise votre langue. Vos préférences d'affichage (comme le thème clair ou sombre) peuvent être enregistrées dans votre navigateur. Cloudflare Turnstile peut utiliser des données techniques pour distinguer les humains des robots. Nous n'utilisons ni cookies publicitaires ni traceurs de suivi, et nos statistiques de visite fonctionnent sans cookies.",
        },
        {
          heading: "9. Conservation des données",
          items: [
            "Demandes de contact : conservées pendant une durée limitée, puis supprimées ou archivées.",
            "Candidatures : conservées après la clôture du poste, puis supprimées, sauf consentement à une conservation plus longue pour de futures opportunités.",
            "Academy : les dossiers des apprenants, y compris les cours terminés, sont conservés après la formation afin de pouvoir confirmer les résultats et les certificats. Les inscriptions non payées ou refusées sont supprimées après 6 mois sans activité, sauf si un paiement y est lié.",
            "Clients Starlink : conservées pendant la durée de l'abonnement, puis le temps nécessaire au suivi de facturation et d'assistance.",
            "Paiements, reçus et remboursements : conservés aussi longtemps que l'exigent nos obligations comptables et fiscales.",
          ],
          body: "Vous pouvez demander la suppression de vos données à tout moment ; nous conserverons seulement ce que la loi nous oblige à garder (par exemple les justificatifs de paiement).",
        },
        {
          heading: "10. Vos droits",
          body: `Vous pouvez demander l'accès à vos données, leur rectification ou leur suppression, vous opposer à un traitement ou retirer votre consentement, en écrivant à ${CONTACT}. Nous pouvons vous demander de prouver votre identité avant de répondre, et nous répondrons dans un délai raisonnable. Lorsqu'une autorité de protection des données existe dans votre pays, vous pouvez également la saisir.`,
        },
        {
          heading: "11. Mineurs",
          body: "Certains cours de l'Academy sont ouverts aux mineurs. Leur inscription requiert le nom, le téléphone et l'accord d'un parent ou tuteur, que nous pouvons contacter au sujet de la formation.",
        },
        {
          heading: "12. Sécurité",
          body: "Nous appliquons des mesures techniques et organisationnelles adaptées : chiffrement des échanges (HTTPS), mots de passe chiffrés de manière irréversible, contrôle d'accès par rôle, vérification de la signature des notifications de paiement, limitation du nombre de requêtes et protection anti-robot de nos formulaires.",
        },
        {
          heading: "13. Modifications",
          body: "Nous pouvons mettre à jour cette politique pour refléter l'évolution de nos services. La date de dernière mise à jour figure en haut de cette page.",
        },
        {
          heading: "14. Contact",
          body: `Pour toute question concernant cette politique ou vos données : ${CONTACT}.`,
        },
      ],
      regulatoryNote:
        "Cette politique est rédigée pour s'aligner sur le cadre réglementaire des marchés à présence physique de Cyber PolCo. En RDC, la ratification de la Convention de l'Union Africaine sur la Cybersécurité et la Protection des Données à Caractère Personnel (Convention de Malabo, 2014) est engagée, avec la création prévue d'une autorité nationale de protection des données. En Namibie, il n'existe pas encore de loi complète en vigueur ; un projet de loi sur la protection des données est en cours d'examen parlementaire.",
    },
    en: {
      title: "Privacy Policy",
      lastUpdated: "December 2026",
      intro:
        "Cyber PolCo (\"we\") respects your privacy. This policy explains what personal data we collect through cyberpolco.com, the client portal and the Cyber PolCo Academy, why, who it is shared with, and your rights over it.",
      sections: [
        {
          heading: "1. Who we are",
          body: `Cyber PolCo Ets, a company registered in Mbujimayi, Democratic Republic of Congo, with a presence in Namibia, is responsible for the data described here. Contact: ${CONTACT}.`,
        },
        {
          heading: "2. Data we collect",
          items: [
            "\"Get in touch\" contact form: name, company, position, email address, subject and message. A copy of your message is emailed to our team inboxes (info@cyberpolco.com and cyberpolco@gmail.com) so that we can reply to you.",
            "Job applications: name, contact details, CV/resume and cover message.",
            "Academy registration and learning: name, email, phone and chosen courses; for some courses, such as English: level, goal, languages spoken, preferred class time, age group, occupation, city, how you heard about us and, for minors, a parent or guardian's name, phone number and consent. During training: quiz answers, progress, grades and certificates.",
            "Referrals: if you sign up with a friend's code, we record the link between your two accounts so the referral discount can be applied.",
            "Starlink customers: name, email, phone, installation sites (name, subscription type, equipment, installation status, renewal dates) and support request history.",
            "Accounts: login ID, password (stored only as an irreversible hash, never in readable form), phone number and password reset requests.",
            "Payments: mobile money number, operator, amount, currency, transaction status and reference, and receipts. We never receive your mobile money PIN.",
            "Automatically: IP address and browser type, used for security and abuse prevention, plus anonymous, aggregated visit statistics.",
          ],
        },
        {
          heading: "3. Why we use it",
          items: [
            "To respond to your inquiries about our services.",
            "To evaluate job applications.",
            "To manage Academy registrations, form class groups, adapt lessons, grade assessments, issue certificates and contact a minor's parent or guardian.",
            "To provide and follow up Starlink subscriptions, including renewal reminders and support.",
            "To collect payments, issue receipts and process refunds.",
            "To send you emails about your account (acknowledgements, login details, receipts, reminders).",
            "To keep our systems secure and meet our legal and accounting obligations.",
          ],
          body: "We do not use your data for marketing without your consent, and we make no decision about you on a fully automated basis.",
        },
        {
          heading: "4. Online payments via pawaPay",
          body: "Online payments (Academy registration and course fees, Starlink subscriptions) are processed by mobile money through our payment provider pawaPay. When you pay, we send pawaPay your phone number, the amount, the currency and a transaction reference; pawaPay identifies your mobile operator and forwards the request to it, and the operator asks you to confirm the payment with your PIN on your phone. We then receive the outcome (successful or failed) so that we can confirm your payment and issue your receipt. Approved refunds are sent back to the same number the same way. pawaPay and your operator process this data under their own privacy policies and the rules that apply to financial services.",
        },
        {
          heading: "5. Our service providers",
          body: "We do not sell personal data. We use the following providers, only to run our services and only to the extent they need:",
          items: [
            "pawaPay — mobile money payments and refunds.",
            "Vercel — website hosting, file storage (CVs, receipts, course materials, photos) and anonymous, cookie-free visit statistics.",
            "Neon — database.",
            "Resend — email delivery.",
            "Cloudflare Turnstile — anti-bot check on our forms.",
            "Upstash — rate limiting (processes your IP address to block abuse).",
            "Google (Gemini) — suggests a grade for some written Academy quiz answers; the answer is sent without your name or contact details, and a teacher always approves or adjusts the grade.",
            "Microsoft (Office online viewer) — displays some course materials in your browser.",
          ],
        },
        {
          heading: "6. International transfers",
          body: "Some of these providers store or process data outside the DRC and Namibia (for example in the United States or the European Union). We choose established providers that apply appropriate security and confidentiality safeguards.",
        },
        {
          heading: "7. Who can see your data at Cyber PolCo",
          body: "Access is limited by role. Teachers see the contact details, progress and the answers they need to teach (level, goal, languages, class time, age group); your other answers are limited to administrators. Technicians see the details of the Starlink customers they look after. Job applications are visible only to the recruitment team and administrators.",
        },
        {
          heading: "8. Cookies",
          body: "We only use necessary cookies: a session cookie while you are signed in to your account, and a cookie that remembers your language. Display preferences (such as light or dark theme) may be stored in your browser. Cloudflare Turnstile may use technical data to tell humans from bots. We use no advertising cookies or tracking pixels, and our visit statistics work without cookies.",
        },
        {
          heading: "9. Data retention",
          items: [
            "Contact inquiries: retained for a limited period, then deleted or archived.",
            "Job applications: retained after the position closes, then deleted, unless you consent to longer retention for future openings.",
            "Academy: learner records, including completed courses, are kept after the training so that we can confirm results and certificates. Unpaid or rejected registrations are deleted after 6 months without activity, unless a payment is linked to them.",
            "Starlink customers: kept for the duration of the subscription, then as long as needed for billing and support follow-up.",
            "Payments, receipts and refunds: kept for as long as our accounting and tax obligations require.",
          ],
          body: "You can ask for your data to be deleted at any time; we will only keep what the law requires us to keep (such as payment records).",
        },
        {
          heading: "10. Your rights",
          body: `You may request access to, correction of, or deletion of your personal data, object to its processing or withdraw your consent, by writing to ${CONTACT}. We may ask you to verify your identity before responding, and we will respond within a reasonable time. Where a data protection authority exists in your country, you may also contact it.`,
        },
        {
          heading: "11. Minors",
          body: "Some Academy courses are open to minors. Their registration requires a parent or guardian's name, phone number and consent, and we may contact that person about the training.",
        },
        {
          heading: "12. Security",
          body: "We apply appropriate technical and organisational safeguards: encryption in transit (HTTPS), irreversibly hashed passwords, role-based access control, signature verification of payment notifications, rate limiting and anti-bot protection on our forms.",
        },
        {
          heading: "13. Changes",
          body: "We may update this policy as our services evolve. The date of the latest update is shown at the top of this page.",
        },
        {
          heading: "14. Contact",
          body: `Questions about this policy or your data: ${CONTACT}.`,
        },
      ],
      regulatoryNote:
        "This policy is written to align with the regulatory environment in Cyber PolCo's physical-presence markets. In the DRC, ratification of the African Union Convention on Cyber Security and Personal Data Protection (the Malabo Convention, 2014) is underway, alongside plans for a national data protection authority. In Namibia, there is currently no enacted comprehensive data protection law; a Data Protection Bill is moving through parliamentary review.",
    },
  },
  refunds: {
    fr: {
      title: "Politique de remboursement",
      lastUpdated: "décembre 2026",
      intro:
        "Cette politique s'applique aux paiements effectués en ligne par mobile money via pawaPay sur cyberpolco.com : frais d'inscription et de cours de la Cyber PolCo Academy, et abonnements Starlink.",
      sections: [
        {
          heading: "1. Frais d'inscription à l'Academy",
          body: "Les frais d'inscription uniques ne sont pas remboursables, sauf si nous refusons votre inscription, ou si vous avez été débité par erreur ou plusieurs fois pour la même inscription.",
        },
        {
          heading: "2. Frais de cours de l'Academy",
          body: "Les frais d'un cours sont remboursables si vous en faites la demande avant le début du cours. Aucun remboursement n'est possible une fois le cours commencé. Si nous annulons un cours ou en reportons le début, vous pouvez choisir un remboursement ou un transfert vers une autre session.",
        },
        {
          heading: "3. Abonnements Starlink",
          body: "Un paiement d'abonnement n'est pas remboursable une fois la période de service payée commencée. Pour ne pas être facturé à la période suivante, prévenez-nous avant la date de renouvellement. Si nous n'avons pas pu activer le service pour la période payée, celle-ci vous est remboursée.",
        },
        {
          heading: "4. Paiements en double ou erronés",
          body: "Si vous avez été débité deux fois, ou d'un montant incorrect, le trop-perçu vous est remboursé une fois la vérification effectuée.",
        },
        {
          heading: "5. Comment demander un remboursement",
          body: `Écrivez à ${REFUND_CONTACT} en indiquant votre nom, votre identifiant client ou apprenant, le numéro de téléphone utilisé pour payer, le numéro de reçu (par exemple REC-CPC-ACAD-…) et le motif de votre demande. Nous vous confirmerons par e-mail si le remboursement est accepté ou refusé.`,
        },
        {
          heading: "6. Délai et mode de remboursement",
          body: "Les remboursements acceptés sont envoyés via pawaPay au même numéro mobile money que celui utilisé pour le paiement, dans un délai de 14 jours après acceptation. Nous ne pouvons pas rembourser vers un autre numéro ou par un autre moyen.",
        },
        {
          heading: "7. Frais de transaction",
          body: "Les frais de transaction prélevés lors du paiement initial ne sont pas remboursés : ils sont déduits du montant remboursé. Par exemple, pour un paiement de 20 USD ayant entraîné 2,50 USD de frais, le remboursement est de 17,50 USD.",
        },
        {
          heading: "8. Contact",
          body: `Pour toute question sur un paiement ou un remboursement : ${CONTACT}.`,
        },
      ],
    },
    en: {
      title: "Refund Policy",
      lastUpdated: "December 2026",
      intro:
        "This policy applies to payments made online by mobile money through pawaPay on cyberpolco.com: Cyber PolCo Academy registration and course fees, and Starlink subscriptions.",
      sections: [
        {
          heading: "1. Academy registration fee",
          body: "The one-time registration fee is non-refundable, unless we reject your registration, or you were charged by mistake or more than once for the same registration.",
        },
        {
          heading: "2. Academy course fees",
          body: "A course fee is refundable if you request it before the course starts. No refund is possible once the course has started. If we cancel a course or postpone its start, you can choose a refund or a transfer to another session.",
        },
        {
          heading: "3. Starlink subscriptions",
          body: "A subscription payment is not refundable once the paid service period has started. To avoid being charged for the next period, let us know before the renewal date. If we were unable to activate the service for a paid period, that period is refunded.",
        },
        {
          heading: "4. Duplicate or incorrect payments",
          body: "If you were charged twice, or the wrong amount, the excess is refunded once we have verified it.",
        },
        {
          heading: "5. How to request a refund",
          body: `Email ${REFUND_CONTACT} with your name, your client or learner ID, the phone number you paid with, the receipt number (for example REC-CPC-ACAD-…) and the reason for your request. We will confirm by email whether the refund is approved or declined.`,
        },
        {
          heading: "6. Timing and method",
          body: "Approved refunds are sent through pawaPay to the same mobile money number that made the payment, within 14 days of approval. We cannot refund to a different number or by any other method.",
        },
        {
          heading: "7. Transaction fees",
          body: "Transaction fees charged on the original payment are not refunded: they are deducted from the refund. For example, for a 20 USD payment that incurred 2.50 USD in fees, the refund is 17.50 USD.",
        },
        {
          heading: "8. Contact",
          body: `Questions about a payment or a refund: ${CONTACT}.`,
        },
      ],
    },
  },
  terms: {
    fr: {
      title: "Conditions d'utilisation",
      lastUpdated: "décembre 2026",
      sections: [
        { heading: "1. Acceptation", body: "En accédant à cyberpolco.com, vous acceptez les présentes conditions d'utilisation." },
        { heading: "2. Objet du site", body: "Ce site fournit des informations sur les services de Cyber PolCo, des articles, des offres d'emploi et un moyen de nous contacter. Il permet aussi de s'inscrire à la Cyber PolCo Academy, de suivre des cours en ligne et de gérer et payer un abonnement Starlink. Les prestations de sécurité et de consulting sont régies par des accords signés séparément." },
        { heading: "3. Comptes", body: "Vous êtes responsable de la confidentialité de votre identifiant et de votre mot de passe, et des actions effectuées depuis votre compte. Prévenez-nous immédiatement à info@cyberpolco.com en cas d'utilisation non autorisée." },
        { heading: "4. Paiements", body: "Les paiements en ligne sont effectués par mobile money via notre prestataire de paiement pawaPay, en dollars américains. Un paiement n'est confirmé qu'après validation par votre opérateur ; un reçu vous est alors délivré. Les remboursements sont régis par notre Politique de remboursement (/refunds)." },
        { heading: "5. Propriété intellectuelle", body: "Tout le contenu (textes, logo, articles, graphismes) est la propriété de Cyber PolCo sauf mention contraire, et ne peut être reproduit sans autorisation écrite." },
        { heading: "6. Utilisation acceptable", body: "Vous vous engagez à ne pas détourner l'usage du site (par exemple : tentative d'accès non autorisé, soumission de fausses informations via les formulaires, téléversement de fichiers malveillants)." },
        { heading: "7. Absence de garantie", body: "Le contenu est fourni à titre d'information générale et ne remplace pas une évaluation de sécurité adaptée à votre organisation." },
        { heading: "8. Droit applicable", body: "Les présentes conditions sont régies par le droit de la République Démocratique du Congo, sans préjudice des dispositions impératives de protection des consommateurs ou des données applicables dans la juridiction de résidence de l'utilisateur (par exemple, la Namibie)." },
        { heading: "9. Modifications", body: "Nous pouvons mettre à jour ces conditions ; la poursuite de l'utilisation du site après modification vaut acceptation." },
        { heading: "10. Contact", body: "info@cyberpolco.com" },
      ],
    },
    en: {
      title: "Terms of Use",
      lastUpdated: "December 2026",
      sections: [
        { heading: "1. Acceptance", body: "By accessing cyberpolco.com, you agree to these Terms of Use." },
        { heading: "2. Purpose of the site", body: "This site provides information about Cyber PolCo's services, articles, job openings, and a way to contact us. It also lets you register for the Cyber PolCo Academy, follow online courses, and manage and pay for a Starlink subscription. Security and consulting engagements are governed by separate signed agreements." },
        { heading: "3. Accounts", body: "You are responsible for keeping your login ID and password confidential, and for activity carried out from your account. Tell us immediately at info@cyberpolco.com if you suspect unauthorized use." },
        { heading: "4. Payments", body: "Online payments are made by mobile money through our payment provider pawaPay, in US dollars. A payment is only confirmed once your mobile operator approves it; a receipt is then issued. Refunds are governed by our Refund Policy (/refunds)." },
        { heading: "5. Intellectual property", body: "All content (text, logo, articles, graphics) is the property of Cyber PolCo unless otherwise credited, and may not be reproduced without written permission." },
        { heading: "6. Acceptable use", body: "You agree not to misuse the site (e.g., attempting unauthorized access, submitting false information via forms, uploading malicious files)." },
        { heading: "7. No warranty", body: "Content is provided for general informational purposes and is not a substitute for a tailored security assessment of your organization." },
        { heading: "8. Governing law", body: "These terms are governed by the laws of the Democratic Republic of Congo, without prejudice to mandatory consumer or data protection provisions applicable in a user's home jurisdiction (e.g., Namibia)." },
        { heading: "9. Changes", body: "We may update these terms; continued use of the site after changes constitutes acceptance." },
        { heading: "10. Contact", body: "info@cyberpolco.com" },
      ],
    },
  },
} satisfies Record<"privacy" | "refunds" | "terms", Record<"fr" | "en", LegalDocumentContent>>;
