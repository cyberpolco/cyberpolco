import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import type { PortalLocale } from "@/lib/i18n/portal-messages";

/** Ten at most, whatever the role: people can't skip it. */
export const MAX_STEPS = 10;

export type WalkthroughStep = {
  title: string;
  body: string;
  /** Menu entries it's about: a page's href, or a submenu's id (NAV_GROUPS in app/admin/layout.tsx). */
  places?: string[];
};

const DASHBOARD = "/admin/dashboard";
const SUBMISSIONS = "/admin/my-submissions";

const STAFF_STEPS: Record<Exclude<Role, "viewer">, WalkthroughStep[]> = {
  super_admin: [
    {
      title: "Welcome to the Cyber PolCo portal",
      body: "You are a super admin: you can open everything. Here are the main things you will do, in ten short steps.",
    },
    {
      title: "Start with the dashboard",
      body: "The key numbers of the company are here. When something goes wrong, such as an email that couldn't be sent, it is listed at the top under \"Problems to look at\".",
      places: [DASHBOARD],
    },
    {
      title: "Manage accounts",
      body: "Create accounts and choose each person's role: the role decides what they can open. The activity log shows logins and important actions.",
      places: ["/admin/users", "/admin/activity-log"],
    },
    {
      title: "Approve pending changes",
      body: "When staff or teachers edit something they didn't create, or a teacher edits a course, it waits here. Compare before and after, then approve or reject it.",
      places: ["/admin/pending-changes"],
    },
    {
      title: "Set up the Academy",
      body: "Create courses, open intakes with their dates and places, and choose which courses each teacher can open.",
      places: ["/admin/academy"],
    },
    {
      title: "Follow the students",
      body: "Under Applications, review registrations that need you, such as someone who paid another way. Under Students, assign a teacher, follow progress and issue certificates.",
      places: ["/admin/academy"],
    },
    {
      title: "Manage Starlink clients",
      body: "Add clients and their kits, set prices and send invoices. A number on the menu means clients are waiting for help.",
      places: ["/admin/starlink"],
    },
    {
      title: "Follow the money",
      body: "See every payment and its status, and the gifts made on the Donate page.",
      places: ["/admin/financial-transactions", "/admin/donations"],
    },
    {
      title: "Run the website and hiring",
      body: "Publish articles and edit the website's pages. Post jobs and move candidates from one stage to the next.",
      places: ["website", "hr"],
    },
    {
      title: "Answer messages",
      body: "Read what people send through the contact form, edit the wording of automatic emails, and choose who gets WhatsApp messages. You're ready to start.",
      places: ["messages"],
    },
  ],
  content_editor: [
    {
      title: "Welcome to the Cyber PolCo portal",
      body: "You look after the website's content. Here are the main things you will do.",
    },
    {
      title: "Start with the dashboard",
      body: "See how your articles are doing: views, shares and subscribers.",
      places: [DASHBOARD],
    },
    {
      title: "Write articles",
      body: "Write each article in French and English. You can schedule it, and send it to subscribers once it's published.",
      places: ["/admin/articles"],
    },
    {
      title: "Edit the website's pages",
      body: "Choose a page, then the section to change: texts, services, team, client logos or achievements.",
      places: ["/admin/cms"],
    },
    {
      title: "Follow your changes",
      body: "New articles don't need approval. Changes to what is already on the website wait for a super admin: see here whether they were approved, and why if they weren't.",
      places: [SUBMISSIONS],
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      places: ["/admin/my-profile"],
    },
  ],
  hr_recruiter: [
    {
      title: "Welcome to the Cyber PolCo portal",
      body: "You look after hiring. Here are the main things you will do.",
    },
    {
      title: "Start with the dashboard",
      body: "See your open jobs and the applications received, at a glance.",
      places: [DASHBOARD],
    },
    {
      title: "Post jobs",
      body: "Create a job offer in French and English and set its closing date. It appears on the Careers page.",
      places: ["/admin/jobs"],
    },
    {
      title: "Follow candidates",
      body: "Open an application to read it, then move the candidate to the next stage. For stages that email the candidate, you check the message before it goes.",
      places: ["/admin/applications"],
    },
    {
      title: "Read messages",
      body: "Messages from the website's contact form arrive here. A number on the menu means some are unread.",
      places: ["/admin/inquiries"],
    },
    {
      title: "Adjust the emails",
      body: "Edit the wording of the automatic emails sent to candidates and clients.",
      places: ["/admin/templates"],
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      places: ["/admin/my-profile"],
    },
  ],
  technician: [
    {
      title: "Welcome to the Cyber PolCo portal",
      body: "You look after Starlink clients. Here are the main things you will do.",
    },
    {
      title: "Start with the dashboard",
      body: "See the clients, their kits and the payments, at a glance.",
      places: [DASHBOARD],
    },
    {
      title: "Answer help requests",
      body: "Clients ask for a call back from their account. You get an email, and the client is marked in the list. Once it's solved, mark the request as resolved.",
      places: ["/admin/starlink"],
    },
    {
      title: "Manage clients and kits",
      body: "Add a client, then each of their kits with its subscription and installation status. Keep them up to date after every visit.",
      places: ["/admin/starlink"],
    },
    {
      title: "Send invoices",
      body: "Open a client to prepare an invoice for a renewal or a new kit. You see the PDF and the email before sending.",
      places: ["/admin/starlink"],
    },
    {
      title: "Check payments",
      body: "See which Starlink subscriptions were paid, are in progress or failed.",
      places: ["/admin/financial-transactions"],
    },
    {
      title: "Read messages",
      body: "Messages from the website's contact form arrive here. A number on the menu means some are unread.",
      places: ["/admin/inquiries"],
    },
    {
      title: "Follow your changes",
      body: "Changes to prices, or to a client you didn't add yourself, wait for a super admin. See here whether they were approved.",
      places: [SUBMISSIONS],
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      places: ["/admin/my-profile"],
    },
  ],
  teacher: [
    {
      title: "Welcome to Cyber PolCo Academy",
      body: "This is where you teach and follow your students. Here are the main things you will do.",
    },
    {
      title: "Complete your profile first",
      body: "Add your name, what you teach and when you're available: your students see it. Your name, phone and qualifications can be changed only once each, so check them before saving.",
      places: ["/admin/academy/my-profile"],
    },
    {
      title: "Share your registration link",
      body: "Your personal link is on the Academy page. Learners who register with it are assigned to you automatically.",
      places: ["/admin/academy"],
    },
    {
      title: "Prepare your courses",
      body: "Under Courses, open the ones given to you and edit their lessons, videos, audios and quizzes. Your changes go live once a super admin approves them.",
      places: ["/admin/academy"],
    },
    {
      title: "Follow your students",
      body: "Under Students, see each student's progress and choose when their lessons open. You only see the students assigned to you.",
      places: ["/admin/academy"],
    },
    {
      title: "Grade written answers",
      body: "Under Quiz Grading, score written answers as soon as you can: the student can't move on until you do.",
      places: ["/admin/academy"],
    },
    {
      title: "Issue certificates",
      body: "When a student has finished and passed, issue the certificate from their page.",
      places: ["/admin/academy"],
    },
    {
      title: "See what you earn",
      body: "Your share of what your students paid is here, payment by payment.",
      places: ["/admin/financial-transactions"],
    },
    {
      title: "Read messages and follow your changes",
      body: "Questions about the Academy arrive under Inquiries. My Submissions tells you whether your course changes were approved. You're ready to start.",
      places: ["/admin/inquiries", SUBMISSIONS],
    },
  ],
};

const VIEWER_STEPS: Record<ViewerType, Record<PortalLocale, WalkthroughStep[]>> = {
  academy_student: {
    en: [
      {
        title: "Welcome to Cyber PolCo Academy",
        body: "This is your student account. Here is how it works, in a few short steps.",
      },
      {
        title: "Open your courses",
        body: "Your courses are here, and you can enroll in others. If a course says \"Pay to unlock\", pay with mobile money and approve the request on your phone.",
        places: ["/admin/academy/my-courses"],
      },
      {
        title: "Take the lessons and tests",
        body: "Press \"Complete lesson\" at the end of each lesson to move on. Some tests have written answers: your teacher grades them before you move on.",
        places: ["/admin/academy/my-courses"],
      },
      {
        title: "Follow your progress",
        body: "See how far you are in each course. Finish every lesson and reach the pass mark to get your certificate.",
        places: ["/admin/academy/progress"],
      },
      {
        title: "Check your profile",
        body: "Find your student ID and your teacher here. You can also set your mobile money and WhatsApp numbers, and change the language.",
        places: ["/admin/academy/profile"],
      },
      {
        title: "Invite a friend",
        body: "Your personal link is at the bottom of your pages. When a friend registers with it, you get a discount on your next course. You're ready to start.",
      },
    ],
    fr: [
      {
        title: "Bienvenue à Cyber PolCo Academy",
        body: "Voici votre compte étudiant. Découvrez son fonctionnement en quelques étapes.",
      },
      {
        title: "Ouvrez vos cours",
        body: "Vos cours sont ici, et vous pouvez vous inscrire à d'autres. Si un cours doit être payé, réglez-le par mobile money et validez la demande sur votre téléphone.",
        places: ["/admin/academy/my-courses"],
      },
      {
        title: "Suivez les leçons et passez les tests",
        body: "Appuyez sur « Terminer la leçon » à la fin de chaque leçon pour avancer. Certains tests ont des réponses écrites : votre enseignant les corrige avant que vous puissiez continuer.",
        places: ["/admin/academy/my-courses"],
      },
      {
        title: "Suivez votre progression",
        body: "Voyez où vous en êtes dans chaque cours. Terminez toutes les leçons et atteignez la note de passage pour obtenir votre certificat.",
        places: ["/admin/academy/progress"],
      },
      {
        title: "Vérifiez votre profil",
        body: "Vous y trouvez votre ID étudiant et votre enseignant. Vous pouvez aussi indiquer vos numéros mobile money et WhatsApp, et changer de langue.",
        places: ["/admin/academy/profile"],
      },
      {
        title: "Invitez un ami",
        body: "Votre lien personnel se trouve en bas de vos pages. Quand un ami s'inscrit avec ce lien, vous obtenez une réduction sur votre prochain cours. Vous pouvez commencer.",
      },
    ],
  },
  starlink_client: {
    en: [
      {
        title: "Welcome to your Starlink account",
        body: "Here you can follow your kits, pay and get help. Here is how it works, in a few short steps.",
      },
      {
        title: "See when to renew",
        body: "The dashboard shows how many days are left before each kit has to be renewed.",
        places: [DASHBOARD],
      },
      {
        title: "Pay and find your invoices",
        body: "Renew a kit with mobile money, then approve the request on your phone. Your invoices and receipts are kept here, with your kits' details.",
        places: ["/admin/starlink/my-info"],
      },
      {
        title: "Test your connection",
        body: "If the internet feels slow, run a speed test and share the result with us.",
        places: ["/admin/starlink/speed-test"],
      },
      {
        title: "Ask for help",
        body: "Choose the kit that has a problem and press the button: a technician will call you back. You're ready to start.",
        places: ["/admin/starlink/get-help"],
      },
    ],
    fr: [
      {
        title: "Bienvenue sur votre compte Starlink",
        body: "Vous pouvez y suivre vos kits, payer et obtenir de l'aide. Découvrez son fonctionnement en quelques étapes.",
      },
      {
        title: "Voyez quand renouveler",
        body: "Le tableau de bord indique combien de jours il reste avant le renouvellement de chaque kit.",
        places: [DASHBOARD],
      },
      {
        title: "Payez et retrouvez vos factures",
        body: "Renouvelez un kit par mobile money, puis validez la demande sur votre téléphone. Vos factures et reçus sont conservés ici, avec les détails de vos kits.",
        places: ["/admin/starlink/my-info"],
      },
      {
        title: "Testez votre connexion",
        body: "Si Internet vous semble lent, lancez un test de débit et partagez-nous le résultat.",
        places: ["/admin/starlink/speed-test"],
      },
      {
        title: "Demandez de l'aide",
        body: "Choisissez le kit qui pose problème et appuyez sur le bouton : un technicien vous rappellera. Vous pouvez commencer.",
        places: ["/admin/starlink/get-help"],
      },
    ],
  },
};

/** The first-login walkthrough for this account. Staff read it in English, like their pages. */
export function walkthroughSteps(
  account: { role: Role; viewerType?: ViewerType | null },
  locale: PortalLocale
): WalkthroughStep[] {
  if (account.role !== "viewer") return STAFF_STEPS[account.role];
  return account.viewerType ? VIEWER_STEPS[account.viewerType][locale] : [];
}
