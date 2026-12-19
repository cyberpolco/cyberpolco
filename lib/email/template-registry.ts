export type TemplateKey =
  | "contact_ack"
  | "apply_ack"
  | "starlink_reminder"
  | "starlink_help_notify_technician"
  | "payment_receipt"
  | "academy_account_ready"
  | "academy_login_migrated"
  | "password_reset"
  | "donation_thanks"
  | "donation_thanks_text"
  | "donation_notify_team";

type LocalizedTemplateContent = { subject: string; body: string };

type TemplateDefinition = {
  label: string;
  description: string;
  variables: string[];
  defaultFr: LocalizedTemplateContent;
  defaultEn: LocalizedTemplateContent;
};

export const TEMPLATE_KEYS: TemplateKey[] = [
  "contact_ack",
  "apply_ack",
  "starlink_reminder",
  "starlink_help_notify_technician",
  "payment_receipt",
  "academy_account_ready",
  "academy_login_migrated",
  "password_reset",
  "donation_thanks",
  "donation_thanks_text",
  "donation_notify_team",
];

// Single source of truth for which templates exist. The admin list page
// renders from this registry, not from arbitrary DB rows, so the UI can
// never show a stray or missing template — see lib/db/templates.ts's
// fallback to defaultFr/defaultEn when a row hasn't been seeded/edited yet.
export const TEMPLATE_REGISTRY: Record<TemplateKey, TemplateDefinition> = {
  contact_ack: {
    label: "Contact form acknowledgement",
    description: "Sent to a visitor right after they submit the contact form.",
    variables: ["firstName", "subject"],
    defaultFr: {
      subject: "Nous avons bien reçu votre message",
      body: `<h2>Merci de nous avoir contactés, {{firstName}}</h2>
        <p>Nous avons bien reçu votre message concernant : <strong>{{subject}}</strong>.</p>
        <p>Notre équipe vous répondra dans les plus brefs délais.</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "We've received your message",
      body: `<h2>Thank you for contacting us, {{firstName}}</h2>
        <p>We've received your message regarding: <strong>{{subject}}</strong>.</p>
        <p>Our team will get back to you shortly.</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  apply_ack: {
    label: "Job application acknowledgement",
    description: "Sent to a candidate right after they submit a job application.",
    variables: ["name", "jobTitle"],
    defaultFr: {
      subject: "Votre candidature a bien été reçue",
      body: `<h2>Merci pour votre candidature, {{name}}</h2>
        <p>Nous avons bien reçu votre candidature pour le poste de <strong>{{jobTitle}}</strong>.</p>
        <p>Notre équipe RH examinera votre dossier et vous recontactera si votre profil correspond.</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your application has been received",
      body: `<h2>Thank you for applying, {{name}}</h2>
        <p>We've received your application for the <strong>{{jobTitle}}</strong> position.</p>
        <p>Our HR team will review your profile and reach out if it's a match.</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  // Historically sent as one bilingual email (both languages stacked in a
  // single HTML with one shared subject) — fr.subject/en.subject are kept
  // identical here on purpose. See renderBilingualTemplate in
  // lib/email/templates.ts for how fr.body/en.body are composed together.
  starlink_reminder: {
    label: "Starlink subscription renewal reminder",
    description:
      "Sent 7 days before a site's Starlink subscription renews (daily cron). Bilingual: both the French and English body below are sent together in one email, so edit both.",
    variables: ["clientName", "siteName", "expiryDate"],
    defaultFr: {
      subject: "Rappel : votre abonnement Starlink expire bientôt / Reminder: your Starlink subscription expires soon",
      body: `<h2>Bonjour {{clientName}},</h2>
      <p>Votre abonnement Starlink pour le site <strong>{{siteName}}</strong> expirera le <strong>{{expiryDate}}</strong>, dans 7 jours.</p>
      <p>Pour éviter toute interruption de service, veuillez contacter notre équipe pour renouveler votre abonnement :</p>
      <ul>
        <li>Email : <a href="mailto:info@cyberpolco.com">info@cyberpolco.com</a></li>
        <li>WhatsApp RDC : <a href="https://wa.me/243828117710">https://wa.me/243828117710</a></li>
        <li>WhatsApp Namibie : <a href="https://wa.me/264812314352">https://wa.me/264812314352</a></li>
      </ul>
      <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Rappel : votre abonnement Starlink expire bientôt / Reminder: your Starlink subscription expires soon",
      body: `<h2>Hello {{clientName}},</h2>
      <p>Your Starlink subscription for site <strong>{{siteName}}</strong> will expire on <strong>{{expiryDate}}</strong>, in 7 days.</p>
      <p>To avoid any service interruption, please contact our team to renew your subscription:</p>
      <ul>
        <li>Email: <a href="mailto:info@cyberpolco.com">info@cyberpolco.com</a></li>
        <li>WhatsApp DRC: <a href="https://wa.me/243828117710">https://wa.me/243828117710</a></li>
        <li>WhatsApp Namibia: <a href="https://wa.me/264812314352">https://wa.me/264812314352</a></li>
      </ul>
      <p>— The Cyber PolCo team</p>`,
    },
  },
  starlink_help_notify_technician: {
    label: "Technician alert — client requested help",
    description: "Sent to every technician and super admin when a Starlink client requests on-site assistance.",
    variables: ["clientName", "clientId", "siteName"],
    defaultFr: {
      subject: "Nouvelle demande d'assistance Starlink",
      body: `<p>{{clientName}} ({{clientId}}) a besoin d'assistance sur le site <strong>{{siteName}}</strong>.</p>`,
    },
    defaultEn: {
      subject: "New Starlink assistance request",
      body: `<p>{{clientName}} ({{clientId}}) needs assistance at site <strong>{{siteName}}</strong>.</p>`,
    },
  },
  payment_receipt: {
    label: "Payment receipt",
    description:
      "Sent to the payer with their PDF receipt attached the moment a mobile money payment completes (Starlink or Academy course fees). A registration-fee receipt goes inside the \"Academy account ready\" email instead. Sent in English.",
    variables: ["payerName", "receiptNumber", "productLabel", "amount"],
    defaultFr: {
      subject: "Votre reçu {{receiptNumber}}",
      body: `<h2>Merci, {{payerName}}</h2>
        <p>Nous avons bien reçu votre paiement de <strong>{{amount}}</strong> pour <strong>{{productLabel}}</strong>.</p>
        <p>Votre reçu <strong>{{receiptNumber}}</strong> est joint à cet e-mail.</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your receipt {{receiptNumber}}",
      body: `<h2>Thank you, {{payerName}}</h2>
        <p>We've received your payment of <strong>{{amount}}</strong> for <strong>{{productLabel}}</strong>.</p>
        <p>Your receipt <strong>{{receiptNumber}}</strong> is attached to this email.</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  academy_account_ready: {
    label: "Academy account ready — login details",
    description:
      "Sent to a learner the moment their registration is paid (or approved by a super admin), with their login ID and temporary password, and one PDF attached: their proof of registration followed by the registration-fee receipt. Sent in the language they registered in.",
    variables: ["name", "loginId", "tempPassword", "loginUrl"],
    defaultFr: {
      subject: "Votre compte Cyber PolCo Academy est prêt",
      body: `<h2>Bienvenue, {{name}}</h2>
        <p>Votre inscription à Cyber PolCo Academy est confirmée. Voici vos identifiants de connexion :</p>
        <ul>
          <li>Identifiant : <strong>{{loginId}}</strong></li>
          <li>Mot de passe temporaire : <strong>{{tempPassword}}</strong></li>
        </ul>
        <p>Vous devrez choisir un nouveau mot de passe lors de votre première connexion.</p>
        <p><a class="button" href="{{loginUrl}}">Me connecter</a></p>
        <p>Vos cours sélectionnés vous attendent dans « Mes cours ».</p>
        <p>Votre attestation d'inscription et le reçu de vos frais d'inscription sont joints à cet e-mail (PDF).</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your Cyber PolCo Academy account is ready",
      body: `<h2>Welcome, {{name}}</h2>
        <p>Your Cyber PolCo Academy registration is confirmed. Here are your login details:</p>
        <ul>
          <li>Login ID: <strong>{{loginId}}</strong></li>
          <li>Temporary password: <strong>{{tempPassword}}</strong></li>
        </ul>
        <p>You'll be asked to choose a new password the first time you log in.</p>
        <p><a class="button" href="{{loginUrl}}">Log in</a></p>
        <p>The courses you picked are waiting for you under "My courses".</p>
        <p>Your proof of registration and the receipt for your registration fee are attached to this email (PDF).</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  academy_login_migrated: {
    label: "Academy — new login ID for an existing student",
    description:
      "Sent to an existing student's personal email when they're given a cpcac…@cyberpolco.com login ID (the only login students can use). Their password doesn't change. Sent in French.",
    variables: ["name", "loginId", "loginUrl"],
    defaultFr: {
      subject: "Votre nouvel identifiant Cyber PolCo Academy",
      body: `<h2>Bonjour {{name}},</h2>
        <p>Pour vous connecter à Cyber PolCo Academy, vous utiliserez désormais ce nouvel identifiant :</p>
        <p><strong>{{loginId}}</strong></p>
        <p>Votre mot de passe ne change pas. Votre matricule et votre adresse e-mail personnelle ne permettent plus de vous connecter.</p>
        <p>Connectez-vous dans l'onglet « Étudiant ». Mot de passe oublié ? Utilisez le lien « Mot de passe oublié ? » sur la page de connexion.</p>
        <p><a class="button" href="{{loginUrl}}">Me connecter</a></p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your new Cyber PolCo Academy login ID",
      body: `<h2>Hello {{name}},</h2>
        <p>From now on, you sign in to Cyber PolCo Academy with this new login ID:</p>
        <p><strong>{{loginId}}</strong></p>
        <p>Your password stays the same. Your Student ID and personal email can no longer be used to sign in.</p>
        <p>Sign in on the "Student" tab. Forgot your password? Use "Forgot password?" on the login page.</p>
        <p><a class="button" href="{{loginUrl}}">Log in</a></p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  password_reset: {
    label: "Password reset link",
    description:
      "Sent when someone uses \"Forgot password?\" on the login page. Students and clients receive it at their personal email. The link expires after 1 hour. Sent in English.",
    variables: ["name", "resetUrl"],
    defaultFr: {
      subject: "Réinitialisez votre mot de passe Cyber PolCo",
      body: `<h2>Bonjour {{name}},</h2>
        <p>Nous avons reçu une demande de réinitialisation de votre mot de passe. Cliquez sur le bouton ci-dessous pour en choisir un nouveau (lien valable 1 heure) :</p>
        <p><a class="button" href="{{resetUrl}}">Choisir un nouveau mot de passe</a></p>
        <p>Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br>{{resetUrl}}</p>
        <p>Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste inchangé.</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Reset your Cyber PolCo password",
      body: `<h2>Hello {{name}},</h2>
        <p>We received a request to reset your password. Click the button below to choose a new one (the link is valid for 1 hour):</p>
        <p><a class="button" href="{{resetUrl}}">Choose a new password</a></p>
        <p>If the button doesn't work, copy this link into your browser:<br>{{resetUrl}}</p>
        <p>If you didn't ask for this, just ignore this email — your current password stays the same.</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  donation_thanks: {
    label: "Donation thank-you",
    description:
      "Sent to a donor the moment their mobile money donation completes, with the PDF receipt attached. Sent in the language they donated in.",
    variables: ["firstName", "amount", "donationDate", "receiptNumber", "donateUrl"],
    defaultFr: {
      subject: "Merci pour votre don, {{firstName}} 💙",
      body: `<h2>Merci infiniment, {{firstName}} !</h2>
        <p>Votre don de <strong>{{amount}}</strong> a bien été reçu. Au nom de toute l'équipe Cyber PolCo, merci pour votre générosité.</p>
        <p>Votre soutien nous aide à poursuivre notre mission : protéger les organisations et les personnes en ligne, sensibiliser aux risques numériques et former les talents de demain en RD Congo, en Namibie et au-delà.</p>
        <table style="width:100%;border-collapse:collapse;margin:20px 0;background:#f5f7fb;border-radius:12px">
          <tr><td style="padding:10px 16px;color:#5b6475">Montant</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{amount}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Date</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{donationDate}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Reçu</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{receiptNumber}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Moyen de paiement</td><td style="padding:10px 16px;text-align:right;font-weight:600">Mobile money (pawaPay)</td></tr>
        </table>
        <p>Votre reçu est joint à cet e-mail au format PDF. Conservez-le pour vos archives.</p>
        <p>Vous souhaitez nous aider davantage ? Partagez notre page de dons avec vos proches :</p>
        <p><a class="button" href="{{donateUrl}}">Partager la page de dons</a></p>
        <p>Avec toute notre gratitude,<br>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Thank you for your donation, {{firstName}} 💙",
      body: `<h2>Thank you so much, {{firstName}}!</h2>
        <p>Your donation of <strong>{{amount}}</strong> has been received. On behalf of the whole Cyber PolCo team, thank you for your generosity.</p>
        <p>Your support helps us carry on our mission: protecting organisations and people online, raising awareness of digital risks, and training tomorrow's talent in DR Congo, Namibia and beyond.</p>
        <table style="width:100%;border-collapse:collapse;margin:20px 0;background:#f5f7fb;border-radius:12px">
          <tr><td style="padding:10px 16px;color:#5b6475">Amount</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{amount}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Date</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{donationDate}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Receipt</td><td style="padding:10px 16px;text-align:right;font-weight:600">{{receiptNumber}}</td></tr>
          <tr><td style="padding:10px 16px;color:#5b6475">Payment method</td><td style="padding:10px 16px;text-align:right;font-weight:600">Mobile money (pawaPay)</td></tr>
        </table>
        <p>Your receipt is attached to this email as a PDF. Keep it for your records.</p>
        <p>Want to help even more? Share our donation page with friends and family:</p>
        <p><a class="button" href="{{donateUrl}}">Share the donation page</a></p>
        <p>With heartfelt thanks,<br>— The Cyber PolCo team</p>`,
    },
  },
  donation_thanks_text: {
    label: "Donation thank-you — SMS / WhatsApp",
    description:
      "Short plain-text thank-you for the donor's phone. NOT SENT YET: it goes out by SMS/WhatsApp once a messaging provider is connected (see lib/messaging/text-message.ts). Keep it under 160 characters; the subject is unused. \"Send me a test\" emails it to you.",
    variables: ["firstName", "amount", "receiptNumber"],
    defaultFr: {
      subject: "SMS / WhatsApp",
      body: "Cyber PolCo : merci {{firstName}} pour votre don de {{amount}} ! Votre reçu {{receiptNumber}} a été envoyé par e-mail.",
    },
    defaultEn: {
      subject: "SMS / WhatsApp",
      body: "Cyber PolCo: thank you {{firstName}} for your {{amount}} donation! Your receipt {{receiptNumber}} has been emailed to you.",
    },
  },
  donation_notify_team: {
    label: "New donation — team alert",
    description:
      "Sent to info@cyberpolco.com and cyberpolco@gmail.com each time a donation completes. Reply-To is the donor. Sent in English.",
    variables: ["donorName", "donorEmail", "donorPhone", "amount", "receiptNumber", "donorMessage", "wallChoice"],
    defaultFr: {
      subject: "Nouveau don : {{amount}} de {{donorName}}",
      body: `<h2>Nouveau don reçu 🎉</h2>
        <p><strong>{{donorName}}</strong> a fait un don de <strong>{{amount}}</strong> (reçu {{receiptNumber}}).</p>
        <p>E-mail : {{donorEmail}}<br>Téléphone : {{donorPhone}}<br>Mur des donateurs : {{wallChoice}}</p>
        <p>Message : {{donorMessage}}</p>
        <p>Un remerciement et le reçu ont été envoyés automatiquement. Répondez à cet e-mail pour écrire au donateur. Détails dans Admin → Dons.</p>`,
    },
    defaultEn: {
      subject: "New donation: {{amount}} from {{donorName}}",
      body: `<h2>New donation received 🎉</h2>
        <p><strong>{{donorName}}</strong> donated <strong>{{amount}}</strong> (receipt {{receiptNumber}}).</p>
        <p>Email: {{donorEmail}}<br>Phone: {{donorPhone}}<br>Supporters wall: {{wallChoice}}</p>
        <p>Message: {{donorMessage}}</p>
        <p>A thank-you and the receipt were sent automatically. Reply to this email to write to the donor. Details in Admin → Donations.</p>`,
    },
  },
};
