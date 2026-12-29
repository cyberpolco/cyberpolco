import { HR_FROM, SALES_FROM } from "./senders";

export type TemplateKey =
  | "contact_ack"
  | "apply_ack"
  | "starlink_reminder"
  | "starlink_due_today"
  | "starlink_overdue"
  | "starlink_help_notify_technician"
  | "payment_receipt"
  | "academy_account_ready"
  | "academy_login_migrated"
  | "password_reset"
  | "donation_thanks"
  | "donation_thanks_text"
  | "donation_notify_team"
  | "article_subscribe_confirm"
  | "article_new"
  | "application_interview"
  | "application_offer"
  | "application_hired"
  | "application_rejected"
  | "starlink_invoice"
  | "starlink_invoice_paid"
  | "starlink_proforma"
  | "certificate_ready"
  | "starlink_reminder_text"
  | "starlink_due_today_text"
  | "starlink_overdue_text"
  | "starlink_invoice_text"
  | "starlink_help_text"
  | "student_report_notify"
  | "student_report_text"
  | "grading_needed_text"
  | "academy_inquiry_text"
  | "job_application_text"
  | "change_reviewed_text"
  | "payment_receipt_text"
  | "academy_account_ready_text"
  | "certificate_ready_text"
  | "whatsapp_welcome_text"
  | "whatsapp_invite";

type LocalizedTemplateContent = { subject: string; body: string };

type TemplateDefinition = {
  label: string;
  // Sender when it isn't the default noreply@ — the preview and test email
  // on /admin/templates use it too, so the signature matches.
  from?: string;
  description: string;
  variables: string[];
  defaultFr: LocalizedTemplateContent;
  defaultEn: LocalizedTemplateContent;
};

export const TEMPLATE_KEYS: TemplateKey[] = [
  "contact_ack",
  "apply_ack",
  "starlink_reminder",
  "starlink_due_today",
  "starlink_overdue",
  "starlink_help_notify_technician",
  "payment_receipt",
  "academy_account_ready",
  "academy_login_migrated",
  "password_reset",
  "donation_thanks",
  "donation_thanks_text",
  "donation_notify_team",
  "article_subscribe_confirm",
  "article_new",
  "application_interview",
  "application_offer",
  "application_hired",
  "application_rejected",
  "starlink_invoice",
  "starlink_invoice_paid",
  "starlink_proforma",
  "certificate_ready",
  "starlink_reminder_text",
  "starlink_due_today_text",
  "starlink_overdue_text",
  "starlink_invoice_text",
  "starlink_help_text",
  "student_report_notify",
  "student_report_text",
  "grading_needed_text",
  "academy_inquiry_text",
  "job_application_text",
  "change_reviewed_text",
  "payment_receipt_text",
  "academy_account_ready_text",
  "certificate_ready_text",
  "whatsapp_welcome_text",
  "whatsapp_invite",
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
      "Sent 7 days before a kit's paid period runs out — the start of its next billing period (daily cron). Not sent once that period is paid. Bilingual: both the French and English body below are sent together in one email, so edit both.",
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
  starlink_due_today: {
    from: SALES_FROM,
    label: "Starlink — renewal day reminder",
    description:
      "Sent from sales@ on the day a kit's next billing period starts, if it isn't paid (daily cron). Not sent for suspended kits or kits without a billing period. Sent in the client's language.",
    variables: ["clientName", "siteName", "dueDate", "amount", "payUrl"],
    defaultFr: {
      subject: "Votre abonnement Starlink se renouvelle aujourd'hui — {{siteName}}",
      body: `<h2>Bonjour {{clientName}},</h2>
        <p>L'abonnement Starlink de votre site <strong>{{siteName}}</strong> se renouvelle aujourd'hui, le <strong>{{dueDate}}</strong>.</p>
        <p>Montant à payer : <strong>{{amount}}</strong></p>
        <p>Vous pouvez payer par M-Pesa au +243 82 811 77 10 (LEON ATUNAKOU), ou par mobile money depuis votre espace client :</p>
        <p><a class="button" href="{{payUrl}}">Payer en ligne</a></p>
        <p>Si vous avez déjà payé, merci de ne pas tenir compte de ce message.</p>
        <p>— L'équipe commerciale de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your Starlink subscription renews today — {{siteName}}",
      body: `<h2>Hello {{clientName}},</h2>
        <p>The Starlink subscription for your site <strong>{{siteName}}</strong> renews today, <strong>{{dueDate}}</strong>.</p>
        <p>Amount due: <strong>{{amount}}</strong></p>
        <p>You can pay by M-Pesa to +243 82 811 77 10 (LEON ATUNAKOU), or by mobile money from your client account:</p>
        <p><a class="button" href="{{payUrl}}">Pay online</a></p>
        <p>If you have already paid, please ignore this message.</p>
        <p>— The Cyber PolCo sales team</p>`,
    },
  },
  starlink_overdue: {
    from: SALES_FROM,
    label: "Starlink — payment overdue (3 days late)",
    description:
      "Sent from sales@ 3 days after a kit's billing period started, if it still isn't paid (daily cron). Not sent for suspended kits or kits without a billing period. Sent in the client's language. The site never suspends anyone by itself.",
    variables: ["clientName", "siteName", "dueDate", "amount", "payUrl"],
    defaultFr: {
      subject: "Paiement en retard : votre abonnement Starlink — {{siteName}}",
      body: `<h2>Bonjour {{clientName}},</h2>
        <p>Nous n'avons pas encore reçu le paiement de l'abonnement Starlink de votre site <strong>{{siteName}}</strong>, attendu le <strong>{{dueDate}}</strong>.</p>
        <p>Montant à payer : <strong>{{amount}}</strong></p>
        <p>Sans paiement, le service peut être suspendu jusqu'au règlement. Pour éviter une coupure, payez par M-Pesa au +243 82 811 77 10 (LEON ATUNAKOU), ou depuis votre espace client :</p>
        <p><a class="button" href="{{payUrl}}">Payer en ligne</a></p>
        <p>Vous avez déjà payé, ou vous rencontrez une difficulté ? Répondez à cet e-mail et nous vous aiderons.</p>
        <p>— L'équipe commerciale de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Payment overdue: your Starlink subscription — {{siteName}}",
      body: `<h2>Hello {{clientName}},</h2>
        <p>We haven't yet received payment for the Starlink subscription for your site <strong>{{siteName}}</strong>, due on <strong>{{dueDate}}</strong>.</p>
        <p>Amount due: <strong>{{amount}}</strong></p>
        <p>Without payment, the service may be suspended until it is settled. To avoid an interruption, pay by M-Pesa to +243 82 811 77 10 (LEON ATUNAKOU), or from your client account:</p>
        <p><a class="button" href="{{payUrl}}">Pay online</a></p>
        <p>Already paid, or having trouble paying? Reply to this email and we'll help.</p>
        <p>— The Cyber PolCo sales team</p>`,
    },
  },
  starlink_help_notify_technician: {
    label: "Staff alert: Starlink client reported an issue",
    description: "Sent to every technician and super admin when a Starlink client reports an issue.",
    variables: ["clientName", "clientId", "siteName", "category", "message"],
    defaultFr: {
      subject: "Un client Starlink signale un problème",
      body: `<p>{{clientName}} ({{clientId}}) signale un problème : <strong>{{category}}</strong>.</p>
        <p>Site : {{siteName}}</p>
        <p>{{message}}</p>`,
    },
    defaultEn: {
      subject: "A Starlink client reported an issue",
      body: `<p>{{clientName}} ({{clientId}}) reported an issue: <strong>{{category}}</strong>.</p>
        <p>Site: {{siteName}}</p>
        <p>{{message}}</p>`,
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
    label: "Donation thank-you — from the co-founder",
    description:
      "A personal letter from Léon M. Atunakou, sent to a donor the moment their mobile money donation completes. It restates the amount; no receipt is attached. Sent from lam@cyberpolco.com with his signature, so replies reach him. Sent in the language they donated in.",
    variables: ["firstName", "amount", "donateUrl"],
    defaultFr: {
      subject: "Merci, {{firstName}} — un mot de notre cofondateur",
      body: `<p>Bonjour {{firstName}},</p>
        <p>Je tenais à vous remercier personnellement pour votre don de <strong>{{amount}}</strong> à Cyber PolCo.</p>
        <p>Lorsque nous avons fondé Cyber PolCo à Mbujimayi, notre objectif était simple : aider les personnes et les organisations de la RD Congo, de la Namibie et d'ailleurs à se protéger en ligne, et donner aux jeunes Africains les compétences pour sécuriser notre avenir numérique. C'est grâce à un soutien comme le vôtre que cet objectif devient réalité, à travers des sessions de sensibilisation, des formations et un accompagnement concret sur le terrain.</p>
        <p>Votre générosité compte énormément pour toute notre équipe. Merci de croire en notre mission.</p>
        <p>Avec toute ma gratitude, au nom de toute l'équipe Cyber PolCo,</p>
        <p><strong>Léon M. Atunakou</strong><br>Cofondateur, Cyber PolCo</p>
        <p style="font-size:13px;color:#5b6475">P.S. Si vous souhaitez aller plus loin, partager <a href="{{donateUrl}}">notre page de dons</a> avec vos proches nous aide énormément.</p>`,
    },
    defaultEn: {
      subject: "Thank you, {{firstName}} — a note from our co-founder",
      body: `<p>Dear {{firstName}},</p>
        <p>I wanted to thank you personally for your donation of <strong>{{amount}}</strong> to Cyber PolCo.</p>
        <p>When we founded Cyber PolCo in Mbujimayi, our goal was simple: to help people and organisations across the DR Congo, Namibia and beyond stay safe online, and to give young Africans the skills to secure our digital future. Support like yours is what turns that goal into reality, through awareness sessions, trainings and hands-on help on the ground.</p>
        <p>Your generosity means a great deal to our whole team. Thank you for believing in our mission.</p>
        <p>With heartfelt thanks, on behalf of the whole Cyber PolCo Team,</p>
        <p><strong>Léon M. Atunakou</strong><br>Co-founder, Cyber PolCo</p>
        <p style="font-size:13px;color:#5b6475">P.S. If you'd like to help even more, sharing <a href="{{donateUrl}}">our donation page</a> with friends and family makes a real difference.</p>`,
    },
  },
  donation_thanks_text: {
    label: "Donation thank-you — WhatsApp",
    description:
      "Short plain-text thank-you from the co-founder, for donors who ticked the WhatsApp box. The subject is unused. \"Send me a test\" emails it to you.",
    variables: ["firstName", "amount"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Bonjour {{firstName}}, merci pour votre don de {{amount}} à Cyber PolCo. Votre soutien compte énormément pour toute l'équipe. — Léon M. Atunakou, cofondateur",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Dear {{firstName}}, thank you for your {{amount}} donation to Cyber PolCo. Your support means a lot to our whole team. — Léon M. Atunakou, Co-founder",
    },
  },
  donation_notify_team: {
    label: "New donation — team alert",
    description:
      "Sent to info@cyberpolco.com and cyberpolco@gmail.com each time a donation completes. Reply-To is the donor. Sent in English.",
    variables: ["donorName", "donorEmail", "donorPhone", "amount", "donorMessage", "wallChoice"],
    defaultFr: {
      subject: "Nouveau don : {{amount}} de {{donorName}}",
      body: `<h2>Nouveau don reçu 🎉</h2>
        <p><strong>{{donorName}}</strong> a fait un don de <strong>{{amount}}</strong>.</p>
        <p>E-mail : {{donorEmail}}<br>Téléphone : {{donorPhone}}<br>Mur des donateurs : {{wallChoice}}</p>
        <p>Message : {{donorMessage}}</p>
        <p>Le mot de remerciement de Léon a été envoyé automatiquement au donateur. Répondez à cet e-mail pour écrire au donateur. Détails dans Admin → Dons.</p>`,
    },
    defaultEn: {
      subject: "New donation: {{amount}} from {{donorName}}",
      body: `<h2>New donation received 🎉</h2>
        <p><strong>{{donorName}}</strong> donated <strong>{{amount}}</strong>.</p>
        <p>Email: {{donorEmail}}<br>Phone: {{donorPhone}}<br>Supporters wall: {{wallChoice}}</p>
        <p>Message: {{donorMessage}}</p>
        <p>Léon's thank-you note was sent to the donor automatically. Reply to this email to write to the donor. Details in Admin → Donations.</p>`,
    },
  },
  article_subscribe_confirm: {
    label: "Article notifications — confirm sign-up",
    description:
      "Sent when someone signs up on the Articles page to be emailed about new articles. They're only added to the list once they click the link. Sent in the language they signed up in.",
    variables: ["confirmUrl"],
    defaultFr: {
      subject: "Confirmez votre inscription aux articles Cyber PolCo",
      body: `<h2>Encore une étape</h2>
        <p>Vous avez demandé à recevoir un e-mail à chaque nouvel article de Cyber PolCo.</p>
        <p><a href="{{confirmUrl}}">Confirmer mon inscription</a></p>
        <p>Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail : vous ne recevrez rien.</p>
        <p>— L'équipe Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Confirm your Cyber PolCo article updates",
      body: `<h2>One more step</h2>
        <p>You asked to get an email each time Cyber PolCo publishes a new article.</p>
        <p><a href="{{confirmUrl}}">Confirm my sign-up</a></p>
        <p>If this wasn't you, just ignore this email — you won't hear from us.</p>
        <p>— The Cyber PolCo team</p>`,
    },
  },
  article_new: {
    label: "Article notifications — new article",
    description:
      "Sent to confirmed subscribers when an article is saved with \"Send to subscribers\" ticked (on its publish date, for scheduled articles). Each subscriber gets it in their own language.",
    variables: ["articleTitle", "articleExcerpt", "articleUrl", "unsubscribeUrl"],
    defaultFr: {
      subject: "Nouvel article : {{articleTitle}}",
      body: `<h2>{{articleTitle}}</h2>
        <p>{{articleExcerpt}}</p>
        <p><a href="{{articleUrl}}">Lire l'article</a></p>
        <p style="font-size:12px;color:#8a8fa3">Vous recevez cet e-mail car vous êtes inscrit aux nouveaux articles de Cyber PolCo. <a href="{{unsubscribeUrl}}">Se désinscrire</a></p>`,
    },
    defaultEn: {
      subject: "New article: {{articleTitle}}",
      body: `<h2>{{articleTitle}}</h2>
        <p>{{articleExcerpt}}</p>
        <p><a href="{{articleUrl}}">Read the article</a></p>
        <p style="font-size:12px;color:#8a8fa3">You're getting this because you signed up for new Cyber PolCo articles. <a href="{{unsubscribeUrl}}">Unsubscribe</a></p>`,
    },
  },
  application_interview: {
    from: HR_FROM,
    label: "Hiring — interview invitation",
    description:
      "Sent from hr@ when a candidate is moved to Interview. HR fills in the date, time, format and link or address, and can edit the email before it goes out. {{message}} is HR's optional note (empty if none).",
    variables: ["name", "jobTitle", "interviewDate", "interviewTime", "interviewFormat", "interviewLocation", "message"],
    defaultFr: {
      subject: "Invitation à un entretien — {{jobTitle}}",
      body: `<h2>Bonjour {{name}},</h2>
        <p>Merci pour votre candidature au poste de <strong>{{jobTitle}}</strong>. Nous avons le plaisir de vous inviter à un entretien.</p>
        <ul>
          <li><strong>Date :</strong> {{interviewDate}}</li>
          <li><strong>Heure :</strong> {{interviewTime}}</li>
          <li><strong>Format :</strong> {{interviewFormat}}</li>
          <li><strong>Lieu / lien :</strong> {{interviewLocation}}</li>
        </ul>
        {{message}}
        <p>Merci de confirmer votre présence en répondant à cet e-mail. Si ce créneau ne vous convient pas, dites-le-nous et nous trouverons une autre date.</p>
        <p>— L'équipe RH de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Interview invitation — {{jobTitle}}",
      body: `<h2>Hello {{name}},</h2>
        <p>Thank you for applying for the <strong>{{jobTitle}}</strong> position. We're pleased to invite you to an interview.</p>
        <ul>
          <li><strong>Date:</strong> {{interviewDate}}</li>
          <li><strong>Time:</strong> {{interviewTime}}</li>
          <li><strong>Format:</strong> {{interviewFormat}}</li>
          <li><strong>Where / link:</strong> {{interviewLocation}}</li>
        </ul>
        {{message}}
        <p>Please confirm you can attend by replying to this email. If the time doesn't work for you, let us know and we'll find another slot.</p>
        <p>— The Cyber PolCo HR team</p>`,
    },
  },
  application_offer: {
    from: HR_FROM,
    label: "Hiring — job offer",
    description:
      "Sent from hr@ when a candidate is moved to Offer. {{compensation}} is either the salary (e.g. \"800 USD per month\") or the revenue share (e.g. \"15% of the revenue from projects you deliver\"), as HR set it.",
    variables: ["name", "jobTitle", "compensation", "startDate", "respondBy", "message"],
    defaultFr: {
      subject: "Offre d'emploi — {{jobTitle}}",
      body: `<h2>Félicitations {{name}} !</h2>
        <p>À l'issue de notre processus de recrutement, nous avons le plaisir de vous proposer le poste de <strong>{{jobTitle}}</strong> chez Cyber PolCo.</p>
        <ul>
          <li><strong>Rémunération :</strong> {{compensation}}</li>
          <li><strong>Date de début proposée :</strong> {{startDate}}</li>
        </ul>
        {{message}}
        <p>Merci de nous faire part de votre décision avant le <strong>{{respondBy}}</strong> en répondant à cet e-mail. N'hésitez pas à nous écrire si vous avez des questions.</p>
        <p>— L'équipe RH de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Job offer — {{jobTitle}}",
      body: `<h2>Congratulations, {{name}}!</h2>
        <p>Following our recruitment process, we're pleased to offer you the <strong>{{jobTitle}}</strong> position at Cyber PolCo.</p>
        <ul>
          <li><strong>Pay:</strong> {{compensation}}</li>
          <li><strong>Proposed start date:</strong> {{startDate}}</li>
        </ul>
        {{message}}
        <p>Please let us know your decision by <strong>{{respondBy}}</strong> by replying to this email. Feel free to write to us with any questions.</p>
        <p>— The Cyber PolCo HR team</p>`,
    },
  },
  application_hired: {
    from: HR_FROM,
    label: "Hiring — welcome aboard",
    description:
      "Sent from hr@ when a candidate is moved to Hired: their first day and where to go.",
    variables: ["name", "jobTitle", "startDate", "startTime", "reportLocation", "message"],
    defaultFr: {
      subject: "Bienvenue chez Cyber PolCo, {{name}} !",
      body: `<h2>Bienvenue dans l'équipe, {{name}} !</h2>
        <p>Nous sommes ravis que vous rejoigniez Cyber PolCo en tant que <strong>{{jobTitle}}</strong>. Voici les informations pour votre premier jour :</p>
        <ul>
          <li><strong>Date :</strong> {{startDate}}</li>
          <li><strong>Heure d'arrivée :</strong> {{startTime}}</li>
          <li><strong>Lieu / lien :</strong> {{reportLocation}}</li>
        </ul>
        {{message}}
        <p>Pour toute question d'ici là, répondez simplement à cet e-mail.</p>
        <p>— L'équipe RH de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Welcome to Cyber PolCo, {{name}}!",
      body: `<h2>Welcome to the team, {{name}}!</h2>
        <p>We're delighted you're joining Cyber PolCo as <strong>{{jobTitle}}</strong>. Here's what you need for your first day:</p>
        <ul>
          <li><strong>Date:</strong> {{startDate}}</li>
          <li><strong>Arrival time:</strong> {{startTime}}</li>
          <li><strong>Where / link:</strong> {{reportLocation}}</li>
        </ul>
        {{message}}
        <p>If you have any questions before then, just reply to this email.</p>
        <p>— The Cyber PolCo HR team</p>`,
    },
  },
  application_rejected: {
    from: HR_FROM,
    label: "Hiring — application not retained",
    description:
      "Sent from hr@ when a candidate is moved to Rejected. {{message}} is HR's optional note, e.g. feedback (empty if none).",
    variables: ["name", "jobTitle", "message"],
    defaultFr: {
      subject: "Votre candidature — {{jobTitle}}",
      body: `<h2>Bonjour {{name}},</h2>
        <p>Merci de l'intérêt que vous portez à Cyber PolCo et du temps consacré à votre candidature au poste de <strong>{{jobTitle}}</strong>.</p>
        <p>Après un examen attentif, nous avons le regret de vous informer que nous ne donnerons pas suite à votre candidature pour ce poste.</p>
        {{message}}
        <p>Nous conservons votre profil et n'hésiterons pas à vous recontacter si une opportunité correspondant à votre parcours se présente. Nous vous souhaitons beaucoup de succès dans vos recherches.</p>
        <p>— L'équipe RH de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Your application — {{jobTitle}}",
      body: `<h2>Hello {{name}},</h2>
        <p>Thank you for your interest in Cyber PolCo and for the time you put into applying for the <strong>{{jobTitle}}</strong> position.</p>
        <p>After careful consideration, we're sorry to let you know that we won't be moving forward with your application for this role.</p>
        {{message}}
        <p>We'll keep your details on file and will get in touch if a role that matches your background comes up. We wish you every success in your search.</p>
        <p>— The Cyber PolCo HR team</p>`,
    },
  },
  starlink_invoice: {
    from: SALES_FROM,
    label: "Starlink — invoice (amount due)",
    description:
      "Sent from sales@ with the invoice PDF attached when staff send a Starlink invoice that isn't paid yet (monthly renewal or kit sale). Staff can edit it before sending. Sent in the client's language.",
    variables: ["clientName", "invoiceNumber", "invoiceSummary", "amount", "dueDate", "payUrl"],
    defaultFr: {
      subject: "Facture {{invoiceNumber}} — Cyber PolCo",
      body: `<h2>Bonjour {{clientName}},</h2>
        <p>Veuillez trouver ci-joint votre facture <strong>{{invoiceNumber}}</strong> :</p>
        <p>{{invoiceSummary}}</p>
        <p>Montant à payer : <strong>{{amount}}</strong>, avant le <strong>{{dueDate}}</strong>.</p>
        <p>Vous pouvez payer par M-Pesa au +243 82 811 77 10 (LEON ATUNAKOU), ou par mobile money directement depuis votre espace client :</p>
        <p><a class="button" href="{{payUrl}}">Payer en ligne</a></p>
        <p>Merci de votre confiance.</p>
        <p>— L'équipe commerciale de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Invoice {{invoiceNumber}} — Cyber PolCo",
      body: `<h2>Hello {{clientName}},</h2>
        <p>Please find attached your invoice <strong>{{invoiceNumber}}</strong>:</p>
        <p>{{invoiceSummary}}</p>
        <p>Amount due: <strong>{{amount}}</strong>, by <strong>{{dueDate}}</strong>.</p>
        <p>You can pay by M-Pesa to +243 82 811 77 10 (LEON ATUNAKOU), or by mobile money straight from your client account:</p>
        <p><a class="button" href="{{payUrl}}">Pay online</a></p>
        <p>Thank you for your trust.</p>
        <p>— The Cyber PolCo sales team</p>`,
    },
  },
  starlink_invoice_paid: {
    from: SALES_FROM,
    label: "Starlink — invoice (paid)",
    description:
      "Sent from sales@ with the invoice PDF attached when the invoice is already paid (balance 0) — either sent as paid, or marked paid later with \"Email the paid invoice\" ticked.",
    variables: ["clientName", "invoiceNumber", "invoiceSummary", "amount"],
    defaultFr: {
      subject: "Facture {{invoiceNumber}} — payée",
      body: `<h2>Merci {{clientName}} !</h2>
        <p>Nous avons bien reçu votre paiement de <strong>{{amount}}</strong>. Vous trouverez ci-joint la facture <strong>{{invoiceNumber}}</strong>, réglée :</p>
        <p>{{invoiceSummary}}</p>
        <p>— L'équipe commerciale de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Invoice {{invoiceNumber}} — paid",
      body: `<h2>Thank you, {{clientName}}!</h2>
        <p>We've received your payment of <strong>{{amount}}</strong>. Attached is invoice <strong>{{invoiceNumber}}</strong>, paid in full:</p>
        <p>{{invoiceSummary}}</p>
        <p>— The Cyber PolCo sales team</p>`,
    },
  },
  starlink_proforma: {
    from: SALES_FROM,
    label: "Starlink — proforma invoice (quotation)",
    description: "Sent from sales@ with a proforma invoice (quotation), e.g. for a new kit, before the client commits.",
    variables: ["clientName", "invoiceNumber", "invoiceSummary", "amount", "dueDate"],
    defaultFr: {
      subject: "Facture proforma {{invoiceNumber}} — Cyber PolCo",
      body: `<h2>Bonjour {{clientName}},</h2>
        <p>Comme convenu, veuillez trouver ci-joint notre facture proforma <strong>{{invoiceNumber}}</strong> :</p>
        <p>{{invoiceSummary}}</p>
        <p>Total : <strong>{{amount}}</strong>. Cette offre est valable jusqu'au <strong>{{dueDate}}</strong>.</p>
        <p>Répondez simplement à cet e-mail pour confirmer ou pour toute question.</p>
        <p>— L'équipe commerciale de Cyber PolCo</p>`,
    },
    defaultEn: {
      subject: "Proforma invoice {{invoiceNumber}} — Cyber PolCo",
      body: `<h2>Hello {{clientName}},</h2>
        <p>As discussed, please find attached our proforma invoice <strong>{{invoiceNumber}}</strong>:</p>
        <p>{{invoiceSummary}}</p>
        <p>Total: <strong>{{amount}}</strong>. This quotation is valid until <strong>{{dueDate}}</strong>.</p>
        <p>Just reply to this email to confirm or with any questions.</p>
        <p>— The Cyber PolCo sales team</p>`,
    },
  },
  certificate_ready: {
    label: "Academy — certificate ready",
    description:
      "Sent to a student when staff issue their certificate, in the certificate's language (French if it has both).",
    variables: ["name", "courseTitle", "certificateNumber", "certificateUrl"],
    defaultFr: {
      subject: "Félicitations, votre certificat est prêt",
      body: `<h2>Félicitations {{name}} !</h2>
        <p>Vous avez réussi le cours <strong>{{courseTitle}}</strong>. Votre certificat n° <strong>{{certificateNumber}}</strong> est prêt.</p>
        <p><a href="{{certificateUrl}}">Voir et télécharger mon certificat</a></p>
        <p>Connectez-vous avec votre identifiant habituel. Le code QR du certificat permet à un employeur ou à une école de vérifier qu'il est authentique.</p>
        <p>— L'équipe Cyber PolCo Academy</p>`,
    },
    defaultEn: {
      subject: "Congratulations, your certificate is ready",
      body: `<h2>Congratulations {{name}}!</h2>
        <p>You passed the course <strong>{{courseTitle}}</strong>. Your certificate no. <strong>{{certificateNumber}}</strong> is ready.</p>
        <p><a href="{{certificateUrl}}">View and download my certificate</a></p>
        <p>Log in with your usual login ID. The QR code on the certificate lets an employer or school check that it's genuine.</p>
        <p>— The Cyber PolCo Academy team</p>`,
    },
  },
  starlink_reminder_text: {
    label: "Starlink renewal reminder — WhatsApp",
    description:
      "Sent 7 days before renewal, with the email. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["clientName", "siteName", "dueDate"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Bonjour {{clientName}}, votre abonnement Starlink pour {{siteName}} se renouvelle le {{dueDate}}. Pensez à prévoir votre paiement. — Cyber PolCo",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Hello {{clientName}}, your Starlink subscription for {{siteName}} renews on {{dueDate}}. Please plan your payment. — Cyber PolCo",
    },
  },
  starlink_due_today_text: {
    label: "Starlink renewal day — WhatsApp / SMS",
    description:
      "Sent on the renewal day, with the email. Goes by SMS if WhatsApp fails, so keep it under 160 characters. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["siteName", "amount", "payUrl"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Cyber PolCo : votre abonnement Starlink ({{siteName}}) est à payer aujourd'hui : {{amount}}. Payez ici : {{payUrl}}",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Cyber PolCo: your Starlink subscription ({{siteName}}) is due today: {{amount}}. Pay here: {{payUrl}}",
    },
  },
  starlink_overdue_text: {
    label: "Starlink payment overdue — WhatsApp / SMS",
    description:
      "Sent 3 days late, with the email. Goes by SMS if WhatsApp fails, so keep it under 160 characters. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["siteName", "amount", "payUrl"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Cyber PolCo : votre paiement Starlink ({{siteName}}) de {{amount}} est en retard de 3 jours. Payez ici : {{payUrl}}",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Cyber PolCo: your Starlink payment ({{siteName}}) of {{amount}} is 3 days late. Pay here: {{payUrl}}",
    },
  },
  starlink_invoice_text: {
    label: "Starlink invoice — WhatsApp",
    description:
      "Sent when an unpaid invoice has been emailed. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["clientName", "invoiceNumber", "amount", "dueDate", "payUrl"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Bonjour {{clientName}}, votre facture Starlink {{invoiceNumber}} de {{amount}} est à payer avant le {{dueDate}}. Le PDF est dans votre e-mail. Pour payer : {{payUrl}} — Cyber PolCo",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Hello {{clientName}}, your Starlink invoice {{invoiceNumber}} for {{amount}} is due by {{dueDate}}. The PDF is in your email. To pay: {{payUrl}} — Cyber PolCo",
    },
  },
  student_report_notify: {
    label: "Staff alert: student reported an issue",
    description: "Sent to every super admin when a student reports an issue from their portal.",
    variables: ["studentName", "studentId", "courseTitle", "category", "message"],
    defaultFr: {
      subject: "Un étudiant signale un problème",
      body: `<p>{{studentName}} ({{studentId}}) signale un problème : <strong>{{category}}</strong>.</p>
        <p>Cours : {{courseTitle}}</p>
        <p>{{message}}</p>`,
    },
    defaultEn: {
      subject: "A student reported an issue",
      body: `<p>{{studentName}} ({{studentId}}) reported an issue: <strong>{{category}}</strong>.</p>
        <p>Course: {{courseTitle}}</p>
        <p>{{message}}</p>`,
    },
  },
  student_report_text: {
    label: "Staff alert: student reported an issue (WhatsApp)",
    description:
      "Sent to super admins who turned WhatsApp on, when a student reports an issue. It doesn't name the student. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: [],
    defaultFr: {
      subject: "WhatsApp",
      body: "Nouveau problème signalé par un étudiant. Détails dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "New student report. Details in the admin area.",
    },
  },
  starlink_help_text: {
    label: "Staff alert: Starlink client reported an issue (WhatsApp)",
    description:
      "Sent to technicians and super admins who turned WhatsApp on, when a Starlink client reports an issue. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["clientName", "clientId", "siteName"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Problème Starlink signalé : {{clientName}} ({{clientId}}), site {{siteName}}. Détails dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Starlink issue reported: {{clientName}} ({{clientId}}), site {{siteName}}. Details in the admin area.",
    },
  },
  grading_needed_text: {
    label: "Teacher alert: test to grade — WhatsApp",
    description:
      "Sent to the student's teacher when a test has written answers to grade. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["courseTitle"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Un test attend votre correction : {{courseTitle}}. Ouvrez la page de correction dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "A test is waiting for you to grade: {{courseTitle}}. Open the grading page in the admin area.",
    },
  },
  academy_inquiry_text: {
    label: "Teacher alert: Academy inquiry — WhatsApp",
    description:
      "Sent to teachers when a visitor writes about the Academy. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: [],
    defaultFr: {
      subject: "WhatsApp",
      body: "Nouveau message pour l'Academy. À lire dans « Inquiries », dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "New message for the Academy. Read it under Inquiries in the admin area.",
    },
  },
  job_application_text: {
    label: "HR alert: job application — WhatsApp",
    description:
      "Sent to HR when someone applies for a job. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["jobTitle"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Nouvelle candidature : {{jobTitle}}. Détails dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "New job application: {{jobTitle}}. Details in the admin area.",
    },
  },
  change_reviewed_text: {
    label: "Staff alert: submission reviewed — WhatsApp",
    description:
      "Sent to staff when a super admin approves or rejects their change. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: [],
    defaultFr: {
      subject: "WhatsApp",
      body: "Une de vos modifications a été examinée. Voyez le résultat dans « My Submissions », dans l'espace admin.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "One of your changes has been reviewed. See the result under My Submissions in the admin area.",
    },
  },
  payment_receipt_text: {
    label: "Payment received — WhatsApp",
    description:
      "Sent with the receipt email. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["payerName", "amount", "receiptNumber"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Bonjour {{payerName}}, nous avons bien reçu votre paiement de {{amount}}. Merci ! Votre reçu {{receiptNumber}} est dans votre e-mail et votre espace en ligne. — Cyber PolCo",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Hello {{payerName}}, we have received your payment of {{amount}}. Thank you! Your receipt {{receiptNumber}} is in your email and your online account. — Cyber PolCo",
    },
  },
  academy_account_ready_text: {
    label: "Academy account ready — WhatsApp",
    description:
      "Sent once the login details have been emailed. Never put login details in it. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["name"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Bonjour {{name}}, votre compte Cyber PolCo Academy est prêt ! Vos identifiants sont dans votre e-mail (regardez aussi dans les spams).",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Hello {{name}}, your Cyber PolCo Academy account is ready! Your login details are in your email (check your spam folder too).",
    },
  },
  certificate_ready_text: {
    label: "Certificate ready — WhatsApp",
    description:
      "Sent with the certificate email. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: ["name", "courseTitle", "certificateUrl"],
    defaultFr: {
      subject: "WhatsApp",
      body: "Félicitations {{name}} ! Votre certificat « {{courseTitle}} » est prêt : {{certificateUrl}} — Cyber PolCo Academy",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "Congratulations {{name}}! Your certificate for {{courseTitle}} is ready: {{certificateUrl}} — Cyber PolCo Academy",
    },
  },
  whatsapp_welcome_text: {
    label: "WhatsApp turned on — confirmation",
    description:
      "Sent when someone turns WhatsApp notifications on. Plain text; the subject is unused. The line about replying STOP is added for you.",
    variables: [],
    defaultFr: {
      subject: "WhatsApp",
      body: "C'est fait ! Vous recevrez aussi vos notifications Cyber PolCo ici. Vos e-mails ne changent pas.",
    },
    defaultEn: {
      subject: "WhatsApp",
      body: "All set! You will also get your Cyber PolCo notifications here. Your emails stay the same.",
    },
  },
  whatsapp_invite: {
    label: "WhatsApp notifications — invitation",
    description:
      "Email asking existing clients and students whether they want WhatsApp notifications. Sent once per person from the WhatsApp page.",
    variables: ["name", "loginUrl"],
    defaultFr: {
      subject: "Recevez aussi vos notifications sur WhatsApp",
      body: `<h2>Bonjour {{name}},</h2>
        <p>Vous pouvez maintenant recevoir vos notifications Cyber PolCo sur WhatsApp, en plus de vos e-mails : rappels, confirmations de paiement et nouvelles de votre compte.</p>
        <p>Pour les activer, connectez-vous à votre espace et répondez « Oui » à la question sur WhatsApp :</p>
        <p><a href="{{loginUrl}}">Ouvrir mon espace</a></p>
        <p>Si vous ne faites rien, rien ne change. Vous pourrez arrêter à tout moment.</p>`,
    },
    defaultEn: {
      subject: "Get your notifications on WhatsApp too",
      body: `<h2>Hello {{name}},</h2>
        <p>You can now get your Cyber PolCo notifications on WhatsApp as well as by email: reminders, payment confirmations and news about your account.</p>
        <p>To turn them on, log in to your account and answer "Yes" to the WhatsApp question:</p>
        <p><a href="{{loginUrl}}">Open my account</a></p>
        <p>If you do nothing, nothing changes. You can stop at any time.</p>`,
    },
  },
};
