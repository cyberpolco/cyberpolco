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
            "Vérification des certificats : chaque certificat porte un numéro et un code QR. Toute personne qui en dispose peut voir, sur notre site, le nom du titulaire, le cours, la date de délivrance, la note globale et si le certificat est toujours valable. Cette page n'est pas référencée dans les moteurs de recherche.",
            "Parrainage : si vous vous inscrivez avec le code d'un ami, nous enregistrons le lien entre vos deux comptes afin d'appliquer la réduction de parrainage.",
            "Clients Starlink : nom, e-mail, téléphone, sites d'installation (nom, type d'abonnement, matériel, statut d'installation, dates de renouvellement) et historique des demandes d'assistance.",
            "Problèmes signalés depuis l'espace étudiant ou client : sujet, cours ou site concerné, votre description, notre réponse et le suivi. Ils sont supprimés avec votre dossier.",
            "Comptes : identifiant de connexion, mot de passe (enregistré uniquement sous forme chiffrée irréversible, jamais en clair), numéros de téléphone (principal et, si vous les indiquez, mobile money, SMS et WhatsApp) et demandes de réinitialisation du mot de passe.",
            "Dons : nom, e-mail, numéro mobile money, montant, message facultatif et votre choix d'apparaître ou non sur le mur des donateurs.",
            "Alertes articles : votre e-mail, la langue choisie et les dates d'inscription, de confirmation et de désinscription.",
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
            "Encaisser les paiements et les dons, émettre les reçus, vous remercier et traiter les remboursements.",
            "Afficher votre prénom et l'initiale de votre nom sur le mur des donateurs, uniquement si vous l'avez choisi (jamais le montant ni votre message).",
            "Vous envoyer des e-mails liés à votre compte (accusés de réception, identifiants, reçus, rappels).",
            "Vous envoyer aussi ces notifications sur WhatsApp, uniquement si vous l'avez accepté ; répondez STOP ou désactivez-les dans votre espace pour les arrêter.",
            "Vous envoyer un e-mail à chaque nouvel article, uniquement si vous vous êtes inscrit et l'avez confirmé ; chaque e-mail contient un lien de désinscription.",
            "Assurer la sécurité et l'intégrité de nos systèmes et respecter nos obligations légales et comptables.",
          ],
          body: "Nous ne faisons pas de prospection commerciale avec vos données sans votre accord et nous ne prenons aucune décision vous concernant de manière entièrement automatisée.",
        },
        {
          heading: "4. Paiements en ligne via pawaPay",
          body: "Les paiements en ligne (frais d'inscription et de cours de l'Academy, abonnements Starlink, dons) sont traités par mobile money via notre prestataire de paiement pawaPay. Lorsque vous payez, nous transmettons à pawaPay votre numéro de téléphone, le montant, la devise et une référence de transaction ; pawaPay identifie votre opérateur et transmet la demande à celui-ci, qui vous demande de confirmer le paiement avec votre code PIN sur votre téléphone. Nous recevons ensuite le résultat (réussi ou échoué) afin de confirmer votre paiement et d'émettre votre reçu. Les remboursements approuvés sont renvoyés au même numéro par la même voie. pawaPay et votre opérateur traitent ces données conformément à leurs propres politiques de confidentialité et aux règles applicables aux services financiers.",
        },
        {
          heading: "5. Nos prestataires techniques",
          body: "Nous ne vendons aucune donnée personnelle. Nous faisons appel aux prestataires suivants, uniquement pour faire fonctionner nos services et dans la limite de ce qui leur est nécessaire :",
          items: [
            "pawaPay — traitement des paiements et remboursements mobile money.",
            "Vercel — hébergement du site, stockage des fichiers (CV, reçus, supports de cours, photos) et statistiques de visite anonymes, sans cookies.",
            "Neon — base de données.",
            "Resend — envoi des e-mails.",
            "WhatsApp (Meta) et Fly.io — envoi des notifications WhatsApp, si vous les avez acceptées (votre numéro et le texte du message).",
            "Africa's Talking — envoi d'un SMS si un rappel de paiement Starlink urgent ne peut pas vous parvenir sur WhatsApp (votre numéro et le texte du message).",
            "Cloudflare Turnstile — vérification anti-robot sur nos formulaires.",
            "Upstash — limitation du nombre de requêtes (traite votre adresse IP pour bloquer les abus).",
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
            "Dons : les dons non payés ou échoués sont supprimés après 30 jours ; les dons reçus sont conservés avec les justificatifs de paiement.",
            "Alertes articles : conservées tant que vous êtes inscrit ; les inscriptions non confirmées et les adresses désinscrites sont supprimées après 30 jours.",
            "Paiements, reçus et remboursements : conservés aussi longtemps que l'exigent nos obligations comptables et fiscales.",
            "Activité des comptes (connexions et actions importantes, avec l'adresse IP) : conservée 12 mois pour des raisons de sécurité, puis supprimée.",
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
            "Certificate check: each certificate has a number and a QR code. Anyone who has them can see, on our website, the holder's name, the course, the issue date, the overall score and whether the certificate is still valid. This page isn't listed in search engines.",
            "Referrals: if you sign up with a friend's code, we record the link between your two accounts so the referral discount can be applied.",
            "Starlink customers: name, email, phone, installation sites (name, subscription type, equipment, installation status, renewal dates) and support request history.",
            "Issues reported from the student or client portal: subject, course or site concerned, your description, our answer and follow-up. They are deleted with your record.",
            "Accounts: login ID, password (stored only as an irreversible hash, never in readable form), phone numbers (main and, if you give them, mobile money, SMS and WhatsApp) and password reset requests.",
            "Donations: name, email, mobile money number, amount, optional message, and whether you chose to appear on the supporters wall.",
            "Article updates: your email, chosen language, and when you signed up, confirmed and unsubscribed.",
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
            "To collect payments and donations, issue receipts, thank you and process refunds.",
            "To show your first name and last initial on the supporters wall, only if you chose to (never the amount or your message).",
            "To send you emails about your account (acknowledgements, login details, receipts, reminders).",
            "To send you these notifications on WhatsApp too, only if you agreed; reply STOP or turn them off in your account to stop them.",
            "To email you each new article, only if you signed up and confirmed; every email has an unsubscribe link.",
            "To keep our systems secure and meet our legal and accounting obligations.",
          ],
          body: "We do not use your data for marketing without your consent, and we make no decision about you on a fully automated basis.",
        },
        {
          heading: "4. Online payments via pawaPay",
          body: "Online payments (Academy registration and course fees, Starlink subscriptions, donations) are processed by mobile money through our payment provider pawaPay. When you pay, we send pawaPay your phone number, the amount, the currency and a transaction reference; pawaPay identifies your mobile operator and forwards the request to it, and the operator asks you to confirm the payment with your PIN on your phone. We then receive the outcome (successful or failed) so that we can confirm your payment and issue your receipt. Approved refunds are sent back to the same number the same way. pawaPay and your operator process this data under their own privacy policies and the rules that apply to financial services.",
        },
        {
          heading: "5. Our service providers",
          body: "We do not sell personal data. We use the following providers, only to run our services and only to the extent they need:",
          items: [
            "pawaPay — mobile money payments and refunds.",
            "Vercel — website hosting, file storage (CVs, receipts, course materials, photos) and anonymous, cookie-free visit statistics.",
            "Neon — database.",
            "Resend — email delivery.",
            "WhatsApp (Meta) and Fly.io — sending WhatsApp notifications, if you agreed to them (your number and the message text).",
            "Africa's Talking — sending an SMS if an urgent Starlink payment reminder can't reach you on WhatsApp (your number and the message text).",
            "Cloudflare Turnstile — anti-bot check on our forms.",
            "Upstash — rate limiting (processes your IP address to block abuse).",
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
            "Donations: unpaid or failed donations are deleted after 30 days; completed donations are kept with the payment records.",
            "Article updates: kept while you're subscribed; unconfirmed sign-ups and unsubscribed addresses are deleted after 30 days.",
            "Payments, receipts and refunds: kept for as long as our accounting and tax obligations require.",
            "Account activity (logins and important actions, with IP address): kept for 12 months for security, then deleted.",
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
    },
  },
  refunds: {
    fr: {
      title: "Politique de remboursement",
      lastUpdated: "décembre 2026",
      intro:
        "Cette politique s'applique aux paiements effectués en ligne par mobile money via pawaPay sur cyberpolco.com : frais d'inscription et de cours de la Cyber PolCo Academy, abonnements Starlink et dons.",
      sections: [
        {
          heading: "1. Frais d'inscription à l'Academy",
          body: "Les frais d'inscription uniques ne sont pas remboursables, sauf si nous refusons votre inscription, ou si vous avez été débité par erreur ou plusieurs fois pour la même inscription.",
        },
        {
          heading: "2. Frais de cours de l'Academy",
          body: "Les frais d'un cours sont remboursables si vous en faites la demande avant le début du cours. Pour un cours organisé en sessions, il s'agit de la date de début de votre session. Aucun remboursement n'est possible une fois le cours commencé. Si nous annulons un cours ou en reportons le début, vous pouvez choisir un remboursement ou un transfert vers une autre session.",
        },
        {
          heading: "3. Abonnements Starlink",
          body: "Un paiement d'abonnement n'est pas remboursable une fois la période de service payée commencée. Pour ne pas être facturé à la période suivante, prévenez-nous avant la date de renouvellement. Si nous n'avons pas pu activer le service pour la période payée, celle-ci vous est remboursée.",
        },
        {
          heading: "4. Dons",
          body: "Les dons sont définitifs et non remboursables, sauf en cas de paiement en double ou d'un montant erroné : la différence est alors remboursée selon les modalités ci-dessous.",
        },
        {
          heading: "5. Paiements en double ou erronés",
          body: "Si vous avez été débité deux fois, ou d'un montant incorrect, le trop-perçu vous est remboursé une fois la vérification effectuée.",
        },
        {
          heading: "6. Comment demander un remboursement",
          body: `Écrivez à ${REFUND_CONTACT} en indiquant votre nom, votre identifiant client ou apprenant, le numéro de téléphone utilisé pour payer, le numéro de reçu (par exemple REC-CPC-ACAD-…) et le motif de votre demande. Nous vous confirmerons par e-mail si le remboursement est accepté ou refusé.`,
        },
        {
          heading: "7. Délai et mode de remboursement",
          body: "Les remboursements acceptés sont envoyés via pawaPay au même numéro mobile money que celui utilisé pour le paiement, dans un délai de 14 jours après acceptation. Nous ne pouvons pas rembourser vers un autre numéro ou par un autre moyen.",
        },
        {
          heading: "8. Frais de transaction",
          body: "Les frais de transaction prélevés lors du paiement initial ne sont pas remboursés : ils sont déduits du montant remboursé. Par exemple, pour un paiement de 20 USD ayant entraîné 2,50 USD de frais, le remboursement est de 17,50 USD.",
        },
        {
          heading: "9. Contact",
          body: `Pour toute question sur un paiement ou un remboursement : ${CONTACT}.`,
        },
      ],
    },
    en: {
      title: "Refund Policy",
      lastUpdated: "December 2026",
      intro:
        "This policy applies to payments made online by mobile money through pawaPay on cyberpolco.com: Cyber PolCo Academy registration and course fees, Starlink subscriptions and donations.",
      sections: [
        {
          heading: "1. Academy registration fee",
          body: "The one-time registration fee is non-refundable, unless we reject your registration, or you were charged by mistake or more than once for the same registration.",
        },
        {
          heading: "2. Academy course fees",
          body: "A course fee is refundable if you request it before the course starts. For a course taught in intakes, that is the start date of your intake. No refund is possible once the course has started. If we cancel a course or postpone its start, you can choose a refund or a transfer to another intake.",
        },
        {
          heading: "3. Starlink subscriptions",
          body: "A subscription payment is not refundable once the paid service period has started. To avoid being charged for the next period, let us know before the renewal date. If we were unable to activate the service for a paid period, that period is refunded.",
        },
        {
          heading: "4. Donations",
          body: "Donations are final and non-refundable, except for a duplicate payment or a wrong amount, where the difference is refunded as described below.",
        },
        {
          heading: "5. Duplicate or incorrect payments",
          body: "If you were charged twice, or the wrong amount, the excess is refunded once we have verified it.",
        },
        {
          heading: "6. How to request a refund",
          body: `Email ${REFUND_CONTACT} with your name, your client or learner ID, the phone number you paid with, the receipt number (for example REC-CPC-ACAD-…) and the reason for your request. We will confirm by email whether the refund is approved or declined.`,
        },
        {
          heading: "7. Timing and method",
          body: "Approved refunds are sent through pawaPay to the same mobile money number that made the payment, within 14 days of approval. We cannot refund to a different number or by any other method.",
        },
        {
          heading: "8. Transaction fees",
          body: "Transaction fees charged on the original payment are not refunded: they are deducted from the refund. For example, for a 20 USD payment that incurred 2.50 USD in fees, the refund is 17.50 USD.",
        },
        {
          heading: "9. Contact",
          body: `Questions about a payment or a refund: ${CONTACT}.`,
        },
      ],
    },
  },
  terms: {
    fr: {
      title: "Conditions d'utilisation",
      lastUpdated: "décembre 2026",
      intro:
        "Les présentes conditions régissent l'utilisation de cyberpolco.com, de l'espace client et de la Cyber PolCo Academy, ainsi que les paiements effectués en ligne. Merci de les lire attentivement.",
      sections: [
        {
          heading: "1. À propos de ces conditions",
          body: "Le site est exploité par Cyber PolCo Ets, entreprise enregistrée à Mbujimayi, en République Démocratique du Congo (« Cyber PolCo », « nous »). En utilisant le site, en créant un compte ou en effectuant un paiement, vous acceptez ces conditions, ainsi que notre Politique de confidentialité (/privacy) et notre Politique de remboursement (/refunds). Si vous avez signé un contrat séparé avec nous, ce contrat prévaut en cas de contradiction.",
        },
        {
          heading: "2. Nos services",
          body: "Le site présente nos services (cybersécurité, consulting, formations, déploiement Starlink et autres services), publie des articles et des offres d'emploi, et permet de nous contacter. Il permet aussi de s'inscrire à la Cyber PolCo Academy, de suivre des cours en ligne, de gérer et payer un abonnement Starlink, et de faire un don. Les prestations de sécurité et de consulting font l'objet d'accords signés séparément.",
        },
        {
          heading: "3. Comptes",
          items: [
            "Vos identifiants (identifiant de connexion et mot de passe temporaire) vous sont envoyés par e-mail. Vous devez changer le mot de passe temporaire lors de votre première connexion.",
            "Vous êtes responsable de la confidentialité de vos identifiants et de toute activité effectuée depuis votre compte. Un compte est personnel : ne le partagez pas.",
            "Les informations que vous nous fournissez doivent être exactes et à jour.",
            "Prévenez-nous immédiatement à info@cyberpolco.com si vous soupçonnez une utilisation non autorisée de votre compte.",
          ],
        },
        {
          heading: "4. Cyber PolCo Academy",
          items: [
            "L'inscription donne lieu à des frais d'inscription uniques ; chaque cours payant est ensuite réglé depuis votre tableau de bord. Les prix affichés au moment du paiement s'appliquent.",
            "L'accès aux cours est personnel et non transférable. Les supports de cours (vidéos, documents, quiz) sont réservés à votre usage personnel : vous ne pouvez pas les copier, les enregistrer, les revendre ni les partager.",
            "Les réponses aux quiz et évaluations doivent être votre propre travail. Certaines réponses rédigées peuvent recevoir une note suggérée automatiquement ; un enseignant valide ou corrige toujours la note finale.",
            "Un certificat est délivré lorsque les conditions de réussite du cours sont remplies. Nous pouvons retirer un certificat obtenu par fraude ou plagiat.",
            "Les horaires, enseignants et contenus peuvent évoluer. Si nous annulons un cours ou en reportons le début, vous pouvez choisir un remboursement ou un transfert vers une autre session.",
            "L'inscription d'un mineur requiert l'accord d'un parent ou tuteur, qui accepte ces conditions en son nom.",
          ],
        },
        {
          heading: "5. Programme de parrainage",
          items: [
            "Chaque apprenant dispose d'un lien de parrainage. Lorsqu'un ami s'inscrit avec ce lien et que son compte est créé (frais d'inscription payés ou inscription approuvée), le parrain obtient 30 % de réduction sur son prochain paiement de cours.",
            "Un apprenant ne peut détenir qu'une seule réduction non utilisée à la fois ; les parrainages effectués entre-temps n'en génèrent pas de nouvelle.",
            "La réduction s'applique uniquement aux paiements de cours par mobile money. Elle n'a aucune valeur monétaire, n'est ni échangeable ni cessible, et ne peut être convertie en argent.",
            "Les parrainages frauduleux (faux comptes, auto-parrainage) entraînent l'annulation de la réduction. Nous pouvons modifier ou arrêter le programme à tout moment ; les réductions déjà acquises restent valables.",
          ],
        },
        {
          heading: "6. Services Starlink",
          items: [
            "Nous fournissons l'équipement, l'installation, l'abonnement et l'assistance pour l'accès Internet par satellite Starlink. Le réseau Starlink est exploité par SpaceX et son utilisation est également soumise aux conditions de Starlink.",
            "La couverture, les débits et la disponibilité dépendent du réseau Starlink, de la météo et de l'emplacement de l'installation ; nous ne pouvons pas les garantir.",
            "L'abonnement est payé à l'avance, par période mensuelle. Nous vous rappelons la date de renouvellement ; en l'absence de paiement, le service peut être suspendu jusqu'au règlement.",
            "Vous devez nous donner accès au site d'installation, utiliser l'équipement conformément aux instructions et nous signaler tout problème depuis votre espace client.",
            "Pour arrêter votre abonnement, prévenez-nous avant la date de renouvellement.",
          ],
        },
        {
          heading: "7. Paiements",
          items: [
            "Les paiements en ligne sont effectués par mobile money via notre prestataire de paiement pawaPay, en dollars américains. Ils sont actuellement disponibles pour les numéros de la RDC (+243).",
            "Un paiement n'est confirmé qu'après validation par votre opérateur (avec votre code PIN, sur votre téléphone). Un reçu vous est alors délivré dans votre espace et par e-mail.",
            "Des frais de transaction peuvent être appliqués par l'opérateur ou le prestataire de paiement.",
            "Les dons sont des contributions volontaires et ponctuelles, sans contrepartie ; ils sont définitifs, sauf erreur de paiement.",
            "Nous pouvons modifier nos prix ; un changement ne s'applique jamais à une période ou un cours déjà payé.",
          ],
        },
        {
          heading: "8. Remboursements",
          body: "Les remboursements sont régis par notre Politique de remboursement (/refunds). Les demandes sont à adresser à admin@cyberpolco.com.",
        },
        {
          heading: "9. Contenu que vous nous transmettez",
          body: "Lorsque vous nous envoyez un message, un CV, un reçu, une réponse à un quiz ou tout autre fichier, vous confirmez qu'il est exact, que vous avez le droit de le partager et qu'il ne contient aucun logiciel malveillant. Vous nous autorisez à l'utiliser uniquement pour traiter votre demande et fournir nos services, conformément à notre Politique de confidentialité (/privacy).",
        },
        {
          heading: "10. Utilisation acceptable",
          body: "Vous vous engagez à ne pas : tenter d'accéder sans autorisation au site, aux comptes d'autres personnes ou à nos systèmes ; contourner nos mesures de sécurité ou la vérification anti-robot ; envoyer de fausses informations ou des fichiers malveillants ; perturber le fonctionnement du site ; ou utiliser nos services à des fins illégales ou frauduleuses.",
        },
        {
          heading: "11. Propriété intellectuelle",
          body: "Tout le contenu du site et de l'Academy (textes, logo, articles, cours, vidéos, quiz, graphismes) appartient à Cyber PolCo ou à ses partenaires, sauf mention contraire, et ne peut être reproduit sans autorisation écrite. Les logos de nos clients et partenaires restent la propriété de leurs titulaires respectifs.",
        },
        {
          heading: "12. Services et liens tiers",
          body: "Nos services s'appuient sur des prestataires tiers (paiement, hébergement, e-mail, réseau Starlink). Le site peut contenir des liens vers d'autres sites ; nous ne sommes pas responsables de leur contenu ni de leurs pratiques.",
        },
        {
          heading: "13. Disponibilité et absence de garantie",
          body: "Nous faisons le nécessaire pour que le site et l'espace client restent disponibles, mais des interruptions (maintenance, panne d'un prestataire, réseau mobile) peuvent survenir. Les articles et contenus publics sont fournis à titre d'information générale et ne remplacent pas une évaluation de sécurité adaptée à votre organisation.",
        },
        {
          heading: "14. Limitation de responsabilité",
          body: "Dans la mesure permise par la loi, Cyber PolCo n'est pas responsable des dommages indirects (perte de données, de chiffre d'affaires ou d'opportunités) liés à l'utilisation du site ou de nos services, ni des défaillances de prestataires tiers hors de notre contrôle. Notre responsabilité totale pour un service est limitée au montant que vous nous avez payé pour ce service au cours des 3 derniers mois. Rien dans ces conditions ne limite les droits que la loi vous accorde et auxquels il ne peut être dérogé.",
        },
        {
          heading: "15. Suspension et résiliation",
          body: "Nous pouvons suspendre ou fermer un compte en cas de violation de ces conditions, de fraude, de non-paiement ou d'atteinte à la sécurité, en vous informant lorsque c'est possible. Vous pouvez demander la fermeture de votre compte à tout moment à info@cyberpolco.com ; les sommes déjà payées sont alors traitées selon notre Politique de remboursement.",
        },
        {
          heading: "16. Droit applicable et litiges",
          body: "Les présentes conditions sont régies par le droit de la République Démocratique du Congo ; pour un litige porté devant les juridictions de Windhoek, le droit namibien s'applique. Dans tous les cas, les dispositions impératives de protection des consommateurs ou des données applicables dans votre pays de résidence restent applicables. En cas de litige, contactez-nous d'abord : nous chercherons une solution amiable dans un délai de 30 jours. À défaut, le litige sera porté devant les juridictions compétentes de Kolwezi (RD Congo) et/ou de Windhoek (Namibie).",
        },
        {
          heading: "17. Modifications",
          body: "Nous pouvons mettre à jour ces conditions pour refléter l'évolution de nos services ; la date de dernière mise à jour figure en haut de cette page. La poursuite de l'utilisation du site après une modification vaut acceptation.",
        },
        {
          heading: "18. Contact",
          body: "Pour toute question sur ces conditions : info@cyberpolco.com.",
        },
      ],
    },
    en: {
      title: "Terms of Use",
      lastUpdated: "December 2026",
      intro:
        "These terms govern your use of cyberpolco.com, the client portal and the Cyber PolCo Academy, and the payments you make online. Please read them carefully.",
      sections: [
        {
          heading: "1. About these terms",
          body: "The site is operated by Cyber PolCo Ets, a company registered in Mbujimayi, Democratic Republic of Congo (\"Cyber PolCo\", \"we\"). By using the site, creating an account or making a payment, you accept these terms, together with our Privacy Policy (/privacy) and Refund Policy (/refunds). If you have signed a separate contract with us, that contract prevails where the two conflict.",
        },
        {
          heading: "2. Our services",
          body: "The site presents our services (cybersecurity, consulting, trainings, Starlink deployment and other services), publishes articles and job openings, and lets you contact us. It also lets you register for the Cyber PolCo Academy, follow online courses, manage and pay for a Starlink subscription, and make a donation. Security and consulting engagements are governed by separately signed agreements.",
        },
        {
          heading: "3. Accounts",
          items: [
            "Your login details (login ID and temporary password) are sent to you by email. You must change the temporary password the first time you sign in.",
            "You are responsible for keeping your login details confidential and for all activity carried out from your account. An account is personal: do not share it.",
            "The information you give us must be accurate and up to date.",
            "Tell us immediately at info@cyberpolco.com if you suspect unauthorized use of your account.",
          ],
        },
        {
          heading: "4. Cyber PolCo Academy",
          items: [
            "Registration involves a one-time registration fee; each paid course is then paid from your dashboard. The prices shown at the time of payment apply.",
            "Course access is personal and non-transferable. Course materials (videos, documents, quizzes) are for your personal use only: you may not copy, record, resell or share them.",
            "Quiz and assessment answers must be your own work. Some written answers may receive an automatically suggested grade; a teacher always approves or adjusts the final grade.",
            "A certificate is issued when the course completion requirements are met. We may withdraw a certificate obtained through fraud or plagiarism.",
            "Schedules, teachers and content may change. If we cancel a course or postpone its start, you can choose a refund or a transfer to another intake.",
            "Registering a minor requires the consent of a parent or guardian, who accepts these terms on the minor's behalf.",
          ],
        },
        {
          heading: "5. Referral programme",
          items: [
            "Every learner has a referral link. When a friend signs up with it and their account is created (registration fee paid or registration approved), the referrer gets 30% off their next course payment.",
            "A learner can hold only one unused discount at a time; referrals made in the meantime do not earn another.",
            "The discount applies only to course payments made by mobile money. It has no cash value, cannot be exchanged or transferred, and cannot be converted into money.",
            "Fraudulent referrals (fake accounts, self-referral) void the discount. We may change or end the programme at any time; discounts already earned remain valid.",
          ],
        },
        {
          heading: "6. Starlink services",
          items: [
            "We provide equipment, installation, subscription and support for Starlink satellite internet access. The Starlink network is operated by SpaceX, and its use is also subject to Starlink's own terms.",
            "Coverage, speeds and availability depend on the Starlink network, the weather and the installation location; we cannot guarantee them.",
            "The subscription is paid in advance, per monthly period. We remind you of the renewal date; if payment is not received, the service may be suspended until it is.",
            "You must give us access to the installation site, use the equipment according to the instructions, and report any problem from your client portal.",
            "To stop your subscription, let us know before the renewal date.",
          ],
        },
        {
          heading: "7. Payments",
          items: [
            "Online payments are made by mobile money through our payment provider pawaPay, in US dollars. They are currently available for DRC (+243) numbers.",
            "A payment is only confirmed once your mobile operator approves it (with your PIN, on your phone). A receipt is then issued in your account and by email.",
            "Transaction fees may be charged by the operator or the payment provider.",
            "Donations are voluntary one-time contributions with nothing given in return; they are final, except in case of a payment error.",
            "We may change our prices; a change never applies to a period or course that is already paid.",
          ],
        },
        {
          heading: "8. Refunds",
          body: "Refunds are governed by our Refund Policy (/refunds). Requests should be sent to admin@cyberpolco.com.",
        },
        {
          heading: "9. Content you send us",
          body: "When you send us a message, CV, receipt, quiz answer or any other file, you confirm that it is accurate, that you have the right to share it, and that it contains no malicious software. You allow us to use it only to handle your request and provide our services, in line with our Privacy Policy (/privacy).",
        },
        {
          heading: "10. Acceptable use",
          body: "You agree not to: attempt unauthorized access to the site, other people's accounts or our systems; bypass our security measures or anti-bot check; submit false information or malicious files; disrupt the site's operation; or use our services for illegal or fraudulent purposes.",
        },
        {
          heading: "11. Intellectual property",
          body: "All content on the site and in the Academy (text, logo, articles, courses, videos, quizzes, graphics) belongs to Cyber PolCo or its partners unless otherwise credited, and may not be reproduced without written permission. The logos of our clients and partners remain the property of their respective owners.",
        },
        {
          heading: "12. Third-party services and links",
          body: "Our services rely on third-party providers (payments, hosting, email, the Starlink network). The site may link to other websites; we are not responsible for their content or practices.",
        },
        {
          heading: "13. Availability and no warranty",
          body: "We work to keep the site and client portal available, but interruptions (maintenance, a provider outage, the mobile network) can happen. Articles and public content are provided for general information and are not a substitute for a security assessment tailored to your organization.",
        },
        {
          heading: "14. Limitation of liability",
          body: "To the extent permitted by law, Cyber PolCo is not liable for indirect losses (loss of data, revenue or opportunity) arising from use of the site or our services, nor for failures of third-party providers beyond our control. Our total liability for a service is limited to the amount you paid us for that service in the preceding 3 months. Nothing in these terms limits rights that the law gives you and that cannot be waived.",
        },
        {
          heading: "15. Suspension and termination",
          body: "We may suspend or close an account in case of a breach of these terms, fraud, non-payment or a security threat, notifying you where possible. You can ask us to close your account at any time at info@cyberpolco.com; amounts already paid are then handled under our Refund Policy.",
        },
        {
          heading: "16. Governing law and disputes",
          body: "These terms are governed by the laws of the Democratic Republic of Congo; for a dispute brought before the courts of Windhoek, Namibian law applies. In all cases, mandatory consumer or data protection provisions in your country of residence continue to apply. If a dispute arises, please contact us first: we will seek an amicable solution within 30 days. Failing that, the dispute will be brought before the competent courts of Kolwezi (DR Congo) and/or Windhoek (Namibia).",
        },
        {
          heading: "17. Changes",
          body: "We may update these terms as our services evolve; the date of the latest update is shown at the top of this page. Continued use of the site after a change constitutes acceptance.",
        },
        {
          heading: "18. Contact",
          body: "Questions about these terms: info@cyberpolco.com.",
        },
      ],
    },
  },
} satisfies Record<"privacy" | "refunds" | "terms", Record<"fr" | "en", LegalDocumentContent>>;
