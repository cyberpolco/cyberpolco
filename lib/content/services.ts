import type { ServiceIconKey } from "./service-icons";
import type { TextAlign } from "@/lib/types/text-align";

export type Service = {
  slug: string;
  icon: ServiceIconKey;
  displayOrder?: number;
  fr: { name: string; tagline: string; description: string; descriptionAlign?: TextAlign; bullets: string[] };
  en: { name: string; tagline: string; description: string; descriptionAlign?: TextAlign; bullets: string[] };
};

// Slugs are also used by SERVICE_TOPICS (lib/inquiries-topic.ts), by
// ServiceIllustration and by the redirects in next.config.ts.
export const services: Service[] = [
  {
    slug: "cybersecurity",
    icon: "shield",
    displayOrder: 0,
    fr: {
      name: "Cybersécurité",
      tagline: "Protéger votre organisation, du conseil à la surveillance continue.",
      description:
        "Nos consultants évaluent la posture de sécurité de votre organisation et vous accompagnent dans la mise en place de politiques, processus et outils adaptés. Notre Centre des Opérations de Sécurité (SOC) surveille vos systèmes en continu pour détecter les menaces et y répondre avant qu'elles ne deviennent des incidents.",
      bullets: [
        "Consulting : audits de sécurité, évaluation des risques et mise en conformité",
        "Élaboration de politiques et procédures de sécurité",
        "SOC / MSSP : surveillance continue de vos systèmes et réseaux",
        "Réponse à incident et assistance d'urgence",
        "Analyse de preuves numériques (forensics)",
        "Revue de sécurité d'applications et de systèmes",
        "Background checks : vérification d'identité et d'antécédents",
      ],
    },
    en: {
      name: "Cybersecurity",
      tagline: "Protecting your organization, from advice to continuous monitoring.",
      description:
        "Our consultants assess your organization's security posture and guide you through putting the right policies, processes, and tools in place. Our Security Operations Center (SOC) continuously monitors your systems to detect and respond to threats before they become incidents.",
      bullets: [
        "Consulting: security audits, risk assessments, and compliance readiness",
        "Security policy and procedure development",
        "SOC / MSSP: continuous monitoring of your systems and networks",
        "Incident response and emergency assistance",
        "Digital forensics and evidence analysis",
        "Application and systems security review",
        "Background checks: identity and background verification",
      ],
    },
  },
  {
    slug: "trainings",
    icon: "graduation-cap",
    displayOrder: 1,
    fr: {
      name: "Formations et LMS",
      tagline: "Apprendre en entreprise, à l'école ou en ligne.",
      description:
        "Nos programmes de formation et de sensibilisation s'adressent aussi bien aux jeunes qu'aux professionnels. Ils se déroulent en entreprise, dans les écoles et universités, ou en ligne sur notre plateforme d'apprentissage (LMS), avec cours, quiz et certificats.",
      bullets: [
        "Programmes de sensibilisation à la cybersécurité en entreprise",
        "Sessions destinées aux écoles et universités",
        "Ateliers pratiques sur le phishing, les mots de passe, les VPN",
        "Plateforme d'apprentissage en ligne (LMS) : cours, quiz et certificats",
        "Frenglify Academy — cours d'anglais et de français en ligne",
        "Contenus disponibles en formule mensuelle ou par session",
      ],
    },
    en: {
      name: "Training & LMS",
      tagline: "Learn at work, at school, or online.",
      description:
        "Our training and awareness programs are designed for young people and professionals alike. They take place in companies, in schools and universities, or online on our learning platform (LMS), with courses, quizzes, and certificates.",
      bullets: [
        "Corporate cybersecurity awareness programs",
        "Sessions for schools and universities",
        "Hands-on workshops on phishing, passwords, and VPNs",
        "Online learning platform (LMS): courses, quizzes, and certificates",
        "Frenglify Academy — online English and French language courses",
        "Available as a monthly program or per-session booking",
      ],
    },
  },
  {
    slug: "software-design",
    icon: "code",
    displayOrder: 2,
    fr: {
      name: "Développement logiciel et design",
      tagline: "Des sites, des logiciels et des visuels conçus pour vous.",
      description:
        "Nous concevons et développons des sites web et des logiciels adaptés à votre activité, avec une identité visuelle soignée. Nous vous accompagnons aussi dans vos projets de transformation numérique, de l'idée à la mise en ligne.",
      bullets: [
        "Conception et développement de sites web",
        "Ingénierie logicielle",
        "Design graphique",
        "Accompagnement de projets de transformation numérique",
      ],
    },
    en: {
      name: "Software Development & Design",
      tagline: "Websites, software, and visuals built for you.",
      description:
        "We design and develop websites and software suited to your business, with a polished visual identity. We also support your digital transformation projects, from first idea to launch.",
      bullets: [
        "Web design and development",
        "Software engineering",
        "Graphic design",
        "Support for digital transformation projects",
      ],
    },
  },
  {
    slug: "connectivity-solutions",
    icon: "satellite-dish",
    displayOrder: 3,
    fr: {
      name: "Solutions de connectivité",
      tagline: "Une connexion internet fiable, même dans les zones les plus reculées.",
      description:
        "Nous installons, configurons et maintenons des kits Starlink pour garantir une connectivité internet stable aux entreprises, institutions et communautés, y compris dans les régions mal desservies par les réseaux traditionnels.",
      bullets: [
        "Installation et configuration de kits Starlink",
        "Optimisation du réseau et de la connectivité",
        "Maintenance et support technique continu",
        "Solutions adaptées aux zones reculées ou mal desservies",
      ],
    },
    en: {
      name: "Connectivity Solutions",
      tagline: "Reliable internet connectivity, even in the most remote areas.",
      description:
        "We install, configure, and maintain Starlink kits to deliver stable internet connectivity for businesses, institutions, and communities — including in regions poorly served by traditional networks.",
      bullets: [
        "Starlink kit installation and configuration",
        "Network setup and connectivity optimization",
        "Ongoing maintenance and technical support",
        "Tailored solutions for remote or underserved areas",
      ],
    },
  },
  {
    slug: "it-security-equipment",
    icon: "server",
    displayOrder: 4,
    fr: {
      name: "Équipements informatiques et de sécurité",
      tagline: "Le bon matériel, vendu et déployé par notre équipe.",
      description:
        "Nous vendons des équipements informatiques et des dispositifs de sécurité, puis nous les déployons chez vous. Un seul interlocuteur vous accompagne, du choix du matériel à sa mise en service.",
      bullets: [
        "Vente d'équipements informatiques, dont les produits HP",
        "Vente de dispositifs de sécurité",
        "Installation, configuration et déploiement sur site",
        "Conseil pour choisir le matériel adapté à vos besoins",
      ],
    },
    en: {
      name: "IT Equipment & Security Devices",
      tagline: "The right equipment, sold and deployed by our team.",
      description:
        "We sell IT equipment and security devices, then deploy them at your site. One team supports you, from choosing the equipment to putting it into service.",
      bullets: [
        "IT equipment sales, including HP products",
        "Security device sales",
        "On-site installation, configuration, and deployment",
        "Advice on choosing the right equipment for your needs",
      ],
    },
  },
  {
    slug: "other-services",
    icon: "clapperboard",
    displayOrder: 5,
    fr: {
      name: "Autres services",
      tagline: "Création de contenu, production média et projets sur mesure.",
      description:
        "Nous créons les contenus qui font connaître votre organisation : photos, vidéos et publications pour vos réseaux sociaux. Vous avez un autre besoin ? Parlez-nous-en, nous étudions aussi les projets sur mesure.",
      bullets: [
        "Création de contenu",
        "Production média",
        "Photographie",
        "Vidéographie",
        "Community management (gestion des réseaux sociaux)",
        "Projets sur mesure — contactez-nous pour en discuter",
      ],
    },
    en: {
      name: "Other Services",
      tagline: "Content creation, media production, and custom projects.",
      description:
        "We create the content that gets your organization noticed: photos, videos, and posts for your social media. Need something else? Tell us about it — we also take on custom projects.",
      bullets: [
        "Content creation",
        "Media production",
        "Photography",
        "Videography",
        "Community management",
        "Custom engagements — get in touch to discuss",
      ],
    },
  },
];

export function getServiceBySlug(slug: string) {
  return services.find((s) => s.slug === slug);
}
