import type { Role } from "@/lib/auth/roles";
import type { ViewerType } from "@/lib/db/users";
import type { PortalLocale } from "@/lib/i18n/portal-messages";

/** Ten at most, whatever the role: people can't skip it. */
export const MAX_STEPS = 10;

export type WalkthroughStep = {
  title: string;
  body: string;
  /** Opened for this step. Its menu entry is pointed at, unless `menu` or `section` says otherwise. */
  page?: string;
  /** Another menu entry's href, or a whole submenu's id (NAV_GROUPS in app/admin/layout.tsx). */
  menu?: string;
  /** Something in the page instead of the menu: the href of a link there, or a data-tour name. */
  section?: string;
};

const DASHBOARD = "/admin/dashboard";
const SUBMISSIONS = "/admin/my-submissions";

const STAFF_STEPS: Record<Exclude<Role, "viewer">, WalkthroughStep[]> = {
  super_admin: [
    {
      title: "Welcome to the Cyber PolCo portal",
      body: "You are a super admin: you can open everything. Your dashboard shows the company's key numbers and, at the top, any problem to look at.",
      page: DASHBOARD,
    },
    {
      title: "Manage accounts",
      body: "Under Users, create accounts and choose each person's role: it decides what they can open. The activity log shows logins and important actions.",
      page: "/admin/users",
      menu: "admin",
    },
    {
      title: "Approve pending changes",
      body: "When staff or teachers edit something they didn't create, or a teacher edits a course, it waits here. Compare before and after, then approve or reject it.",
      page: "/admin/pending-changes",
    },
    {
      title: "Set up the Academy",
      body: "Create courses, open intakes with their dates, and choose which courses each teacher can open.",
      page: "/admin/academy",
    },
    {
      title: "Follow the students",
      body: "Assign a teacher, follow progress and issue certificates from each student's page. Online registrations that need you are under Applications.",
      page: "/admin/academy",
      section: "/admin/academy/students",
    },
    {
      title: "Manage Starlink clients",
      body: "Add clients and their kits, set prices and send invoices.",
      page: "/admin/starlink",
    },
    {
      title: "Follow the money",
      body: "See every payment and its status, and the gifts made on the Donate page.",
      page: "/admin/financial-transactions",
      menu: "finance",
    },
    {
      title: "Run the website",
      body: "Publish articles, and edit the website's pages under CMS.",
      page: "/admin/articles",
      menu: "website",
    },
    {
      title: "Manage hiring",
      body: "Post jobs, then move candidates from one stage to the next.",
      page: "/admin/jobs",
      menu: "hr",
    },
    {
      title: "Answer messages",
      body: "Read what people send through the contact form, choose who gets WhatsApp messages, and edit the wording of automatic emails. You're ready to start.",
      page: "/admin/inquiries",
      menu: "messages",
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
      page: DASHBOARD,
    },
    {
      title: "Write articles",
      body: "Write each article in French and English. You can schedule it, and send it to subscribers once it's published.",
      page: "/admin/articles",
    },
    {
      title: "Edit the website's pages",
      body: "Choose a page, then the section to change: texts, services, team, client logos or achievements.",
      page: "/admin/cms",
    },
    {
      title: "Follow your changes",
      body: "New articles don't need approval. Changes to what is already on the website wait for a super admin: see here whether they were approved, and why if they weren't.",
      page: SUBMISSIONS,
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      page: "/admin/my-profile",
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
      page: DASHBOARD,
    },
    {
      title: "Post jobs",
      body: "Create a job offer in French and English and set its closing date. It appears on the Careers page.",
      page: "/admin/jobs",
    },
    {
      title: "Follow candidates",
      body: "Open an application to read it, then move the candidate to the next stage. For stages that email the candidate, you check the message before it goes.",
      page: "/admin/applications",
    },
    {
      title: "Read messages",
      body: "Messages from the website's contact form arrive here. A number on this entry means some are unread.",
      page: "/admin/inquiries",
    },
    {
      title: "Adjust the emails",
      body: "Edit the wording of the automatic emails sent to candidates and clients.",
      page: "/admin/templates",
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      page: "/admin/my-profile",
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
      page: DASHBOARD,
    },
    {
      title: "Answer reported issues",
      body: "Clients report problems from their account. You get an email, and a number shows here. Write a short answer for them, and mark the report as resolved once it's solved.",
      page: "/admin/reports",
    },
    {
      title: "Manage clients and kits",
      body: "Add a client here, then each of their kits. Open a client in the list to update their kits or send an invoice: you see the PDF and the email first.",
      page: "/admin/starlink",
      section: "/admin/starlink/new",
    },
    {
      title: "Check payments",
      body: "See which Starlink subscriptions were paid, are in progress or failed.",
      page: "/admin/financial-transactions",
    },
    {
      title: "Read messages",
      body: "Messages from the website's contact form arrive here. A number on this entry means some are unread.",
      page: "/admin/inquiries",
    },
    {
      title: "Follow your changes",
      body: "Changes to prices, or to a client you didn't add yourself, wait for a super admin. See here whether they were approved.",
      page: SUBMISSIONS,
    },
    {
      title: "Check your profile",
      body: "Add your phone number and choose whether you want WhatsApp notifications. Greyed-out menu entries are outside your role. You're ready to start.",
      page: "/admin/my-profile",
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
      page: "/admin/academy/my-profile",
    },
    {
      title: "Share your registration link",
      body: "Your personal link shows on this page once your name is saved. Learners who register with it are assigned to you automatically.",
      page: "/admin/academy",
      section: "teacher-link",
    },
    {
      title: "Prepare your courses",
      body: "Under Courses, open the ones given to you and edit their lessons, videos, audios and quizzes. Your changes go live once a super admin approves them.",
      page: "/admin/academy",
      section: "/admin/academy/courses",
    },
    {
      title: "Follow your students",
      body: "Under Students, see each student's progress and choose when their lessons open. When a student has finished and passed, issue the certificate from their page.",
      page: "/admin/academy",
      section: "/admin/academy/students",
    },
    {
      title: "Grade written answers",
      body: "Under Quiz Grading, score written answers as soon as you can: the student can't move on until you do.",
      page: "/admin/academy",
      section: "/admin/academy/grading",
    },
    {
      title: "See what you earn",
      body: "Your share of what your students paid is here, payment by payment.",
      page: "/admin/financial-transactions",
    },
    {
      title: "Read messages",
      body: "Questions about the Academy, sent from the website, arrive here. A number on this entry means some are unread.",
      page: "/admin/inquiries",
    },
    {
      title: "Follow your changes",
      body: "See whether your course changes were approved, and why if they weren't. You're ready to start.",
      page: SUBMISSIONS,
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
        page: "/admin/academy/my-courses",
      },
      {
        title: "Take the lessons and tests",
        body: "Press \"Complete lesson\" at the end of each lesson to move on. Some tests have written answers: your teacher grades them before you move on.",
        page: "/admin/academy/my-courses",
      },
      {
        title: "Follow your progress",
        body: "See how far you are in each course. Finish every lesson and reach the pass mark to get your certificate.",
        page: "/admin/academy/progress",
      },
      {
        title: "Check your profile",
        body: "Find your student ID and your teacher here. You can also set your mobile money and WhatsApp numbers, and change the language.",
        page: "/admin/academy/profile",
      },
      {
        title: "Report an issue",
        body: "If something doesn't work, tell us here, then follow our answer on the same page. You'll find this page in the menu.",
        page: "/admin/report-issue",
        section: "report-issue",
      },
      {
        title: "Invite a friend",
        body: "This link is yours. When a friend registers with it, you get a discount on your next course. You're ready to start.",
        page: DASHBOARD,
        section: "refer-friend",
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
        page: "/admin/academy/my-courses",
      },
      {
        title: "Suivez les leçons et passez les tests",
        body: "Appuyez sur « Terminer la leçon » à la fin de chaque leçon pour avancer. Certains tests ont des réponses écrites : votre enseignant les corrige avant que vous puissiez continuer.",
        page: "/admin/academy/my-courses",
      },
      {
        title: "Suivez votre progression",
        body: "Voyez où vous en êtes dans chaque cours. Terminez toutes les leçons et atteignez la note de passage pour obtenir votre certificat.",
        page: "/admin/academy/progress",
      },
      {
        title: "Vérifiez votre profil",
        body: "Vous y trouvez votre ID étudiant et votre enseignant. Vous pouvez aussi indiquer vos numéros mobile money et WhatsApp, et changer de langue.",
        page: "/admin/academy/profile",
      },
      {
        title: "Signalez un problème",
        body: "Si quelque chose ne marche pas, dites-le-nous ici, puis suivez notre réponse sur la même page. Vous la trouverez dans le menu.",
        page: "/admin/report-issue",
        section: "report-issue",
      },
      {
        title: "Invitez un ami",
        body: "Ce lien est le vôtre. Quand un ami s'inscrit avec ce lien, vous obtenez une réduction sur votre prochain cours. Vous pouvez commencer.",
        page: DASHBOARD,
        section: "refer-friend",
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
        page: DASHBOARD,
      },
      {
        title: "Pay and find your invoices",
        body: "Renew a kit with mobile money, then approve the request on your phone. Your invoices and receipts are kept here, with your kits' details.",
        page: "/admin/starlink/my-info",
      },
      {
        title: "Test your connection",
        body: "If the internet feels slow, run a speed test and share the result with us.",
        page: "/admin/starlink/speed-test",
      },
      {
        title: "Report an issue",
        body: "Tell us what is wrong with a kit, a payment or your account, then follow our answer on the same page. You're ready to start.",
        page: "/admin/report-issue",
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
        page: DASHBOARD,
      },
      {
        title: "Payez et retrouvez vos factures",
        body: "Renouvelez un kit par mobile money, puis validez la demande sur votre téléphone. Vos factures et reçus sont conservés ici, avec les détails de vos kits.",
        page: "/admin/starlink/my-info",
      },
      {
        title: "Testez votre connexion",
        body: "Si Internet vous semble lent, lancez un test de débit et partagez-nous le résultat.",
        page: "/admin/starlink/speed-test",
      },
      {
        title: "Signalez un problème",
        body: "Dites-nous ce qui ne va pas avec un kit, un paiement ou votre compte, puis suivez notre réponse sur la même page. Vous pouvez commencer.",
        page: "/admin/report-issue",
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
