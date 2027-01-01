import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { devotionals } from "../src/db/schema";

const DAYS = [
  {
    day: 1,
    title: "Protege tu Corazón",
    verse: "2 Crónicas 16:9",
    content:
      "Ayuno de Daniel - Día 1 (1 de enero de 2027)\n\nLectura Bíblica: 2 Crónicas 16:9\n\nEnfoque del día: Guardar nuestro corazón delante de Dios, recordando que Sus ojos contemplan toda la tierra para mostrar Su poder a favor de quienes tienen un corazón perfecto para con Él.",
  },
  {
    day: 2,
    title: "La Obra de Dios",
    verse: "Habacuc 1:5; Mateo 11:1-6",
    content:
      "Ayuno de Daniel - Día 2 (2 de enero de 2027)\n\nLecturas Bíblicas: Habacuc 1:5 y Mateo 11:1-6\n\nEnfoque del día: Reconocer la obra que Dios está haciendo en este tiempo y permanecer firmes sin tropezar en Su propósito.",
  },
  {
    day: 3,
    title: "Generosidad en el Sacerdocio",
    verse: "Hebreos 7:1-10",
    content:
      "Ayuno de Daniel - Día 3 (3 de enero de 2027)\n\nLectura Bíblica: Hebreos 7:1-10\n\nEnfoque del día: Honrar a Dios con un corazón generoso, reconociendo el sacerdocio eterno de Cristo.",
  },
  {
    day: 4,
    title: "Trastornando el Sistema del Mundo",
    verse: "1 Juan 2:15-17; Juan 3:16; Hechos 17:6",
    content:
      "Ayuno de Daniel - Día 4 (4 de enero de 2027)\n\nLecturas Bíblicas: 1 Juan 2:15-17, Juan 3:16 y Hechos 17:6\n\nEnfoque del día: No amar el sistema del mundo, sino vivir movidos por el amor del Padre y llevar el Evangelio que transforma ciudades.",
  },
  {
    day: 5,
    title: "Factores Detonantes",
    verse: "Isaías 51:1; Juan 6:5-10",
    content:
      "Ayuno de Daniel - Día 5 (5 de enero de 2027)\n\nLecturas Bíblicas: Isaías 51:1 y Juan 6:5-10\n\nEnfoque del día: Mirar la roca de donde fuimos cortados y poner lo poco que tenemos en manos de Jesús para que Él lo multiplique.",
  },
  {
    day: 6,
    title: "Bajo el Régimen del Espíritu Santo",
    verse: "Romanos 7:6",
    content:
      "Ayuno de Daniel - Día 6 (6 de enero de 2027)\n\nLectura Bíblica: Romanos 7:6\n\nEnfoque del día: Servir a Dios bajo el régimen nuevo del Espíritu y no bajo la letra vieja.",
  },
  {
    day: 7,
    title: "Principios y Configuraciones en la Visión",
    verse: "Ezequiel 43:10-12",
    content:
      "Ayuno de Daniel - Día 7 (7 de enero de 2027)\n\nLectura Bíblica: Ezequiel 43:10-12\n\nEnfoque del día: Alinear nuestra vida, diseño y casa a los principios y estatutos de la visión que Dios nos ha dado.",
  },
  {
    day: 8,
    title: "Impartición, Formación y Delegación",
    verse: "Génesis 2:4-15",
    content:
      "Ayuno de Daniel - Día 8 (8 de enero de 2027)\n\nLectura Bíblica: Génesis 2:4-15\n\nEnfoque del día: Recibir la impartición de vida de Dios, ser formados por Él y asumir con fidelidad lo que nos delega para labrar y guardar.",
  },
  {
    day: 9,
    title: "Las Ruedas de la Visión",
    verse: "Ezequiel 1:16-20; Ezequiel 10:2 (9-10)",
    content:
      "Ayuno de Daniel - Día 9 (9 de enero de 2027)\n\nLecturas Bíblicas: Ezequiel 1:16-20 y Ezequiel 10:2, 9-10\n\nEnfoque del día: Avanzar en la dirección exacta del Espíritu Santo, sin desviarnos del movimiento de Dios.",
  },
  {
    day: 10,
    title: "Selección",
    verse: "Jueces 7:1-7 (21-22)",
    content:
      "Ayuno de Daniel - Día 10 (10 de enero de 2027)\n\nLectura Bíblica: Jueces 7:1-7, 21-22\n\nEnfoque del día: Permanecer alertas, humildes y dispuestos para que la victoria sea atribuida únicamente al Señor.",
  },
  {
    day: 11,
    title: "Enviados",
    verse: "Efesios 1:19-23; Lucas 10:17-18",
    content:
      "Ayuno de Daniel - Día 11 (11 de enero de 2027)\n\nLecturas Bíblicas: Efesios 1:19-23 y Lucas 10:17-18\n\nEnfoque del día: Caminar en la autoridad y el poder de Cristo como enviados suyos.",
  },
  {
    day: 12,
    title: "Ligamento y Coyunturas",
    verse: "Ezequiel 37:7; Efesios 4:15-16; Colosenses 2:19",
    content:
      "Ayuno de Daniel - Día 12 (12 de enero de 2027)\n\nLecturas Bíblicas: Ezequiel 37:7, Efesios 4:15-16 y Colosenses 2:19\n\nEnfoque del día: Crecer unidos como cuerpo bien concertado y unido entre sí por todas las coyunturas, asidos de la Cabeza que es Cristo.",
  },
  {
    day: 13,
    title: "Negocios del Padre",
    verse: "Lucas 2:49; 2 Timoteo 2:3-4",
    content:
      "Ayuno de Daniel - Día 13 (13 de enero de 2027)\n\nLecturas Bíblicas: Lucas 2:49 y 2 Timoteo 2:3-4\n\nEnfoque del día: Enfocarnos en los negocios del Padre sin enredarnos en las distracciones de esta vida.",
  },
  {
    day: 14,
    title: "Hijos, Herederos, Legados",
    verse: "1 Reyes 19:16-20 (11); 1 Reyes 3:11",
    content:
      "Ayuno de Daniel - Día 14 (14 de enero de 2027)\n\nLecturas Bíblicas: 1 Reyes 19:16-20 (11) y 1 Reyes 3:11\n\nEnfoque del día: Pedir sabiduría de lo alto para cuidar el legado espiritual y formar nuevas generaciones.",
  },
  {
    day: 15,
    title: "Conservación",
    verse: "Génesis 11:2; Deuteronomio 1:6",
    content:
      "Ayuno de Daniel - Día 15 (15 de enero de 2027)\n\nLecturas Bíblicas: Génesis 11:2 y Deuteronomio 1:6\n\nEnfoque del día: Discernir cuándo avanzar hacia la tierra prometida y no quedarnos estancados en el mismo monte.",
  },
  {
    day: 16,
    title: "Propósito Divino y Planes Personales",
    verse: "Génesis 13:3-11; Génesis 20:1",
    content:
      "Ayuno de Daniel - Día 16 (16 de enero de 2027)\n\nLecturas Bíblicas: Génesis 13:3-11 y Génesis 20:1\n\nEnfoque del día: Rendir nuestros planes personales al propósito eterno y perfecto de Dios.",
  },
  {
    day: 17,
    title: "Activando un Avivamiento",
    verse: "Daniel 4:26; Mateo 4:17-18 (20)",
    content:
      "Ayuno de Daniel - Día 17 (17 de enero de 2027)\n\nLecturas Bíblicas: Daniel 4:26 y Mateo 4:17-18, 20\n\nEnfoque del día: Reconocer que los cielos gobiernan y responder con arrepentimiento y obediencia inmediata al llamado de Jesús.",
  },
  {
    day: 18,
    title: "Libres y Sanos",
    verse: "Génesis 4:5-13",
    content:
      "Ayuno de Daniel - Día 18 (18 de enero de 2027)\n\nLectura Bíblica: Génesis 4:5-13\n\nEnfoque del día: Entregar toda raíz de enojo, envidia o herida a Dios para caminar en libertad y sanidad interior.",
  },
  {
    day: 19,
    title: "Diseños",
    verse: "Ezequiel 10:2-3",
    content:
      "Ayuno de Daniel - Día 19 (19 de enero de 2027)\n\nLectura Bíblica: Ezequiel 10:2-3\n\nEnfoque del día: Buscar que la gloria de Dios llene el templo y reflejar Su diseño celestial en todo lo que hacemos.",
  },
  {
    day: 20,
    title: "Propósito",
    verse: "Romanos 8:28-32",
    content:
      "Ayuno de Daniel - Día 20 (20 de enero de 2027)\n\nLectura Bíblica: Romanos 8:28-32\n\nEnfoque del día: Confiar en que todas las cosas ayudan a bien a los que aman a Dios y conforme a Su propósito son llamados.",
  },
  {
    day: 21,
    title: "Quién Verdaderamente Soy",
    verse: "Romanos 8:28-29; 2 Corintios 3:18",
    content:
      "Ayuno de Daniel - Día 21 (21 de enero de 2027)\n\nLecturas Bíblicas: Romanos 8:28-29 y 2 Corintios 3:18\n\nEnfoque del día: Contemplar a cara descubierta la gloria del Señor para ser transformados de gloria en gloria a la imagen de Cristo.",
  },
];

async function main() {
  console.log("Seeding 21 days of Ayuno de Daniel (Jan 1 - Jan 21, 2027)...");

  for (const item of DAYS) {
    const slug = `ayuno-de-daniel-2027-dia-${item.day}`;
    const dayStr = String(item.day).padStart(2, "0");
    const date = new Date(`2027-01-${dayStr}T12:00:00.000Z`);
    const title = `Ayuno de Daniel - Día ${item.day}: ${item.title}`;

    const existing = await db.query.devotionals.findFirst({
      where: eq(devotionals.slug, slug),
    });

    if (existing) {
      await db
        .update(devotionals)
        .set({
          title,
          type: "challenge",
          verse: item.verse,
          content: item.content,
          author: "Equipo Pastoral ICCI",
          date,
          isPublished: true,
        })
        .where(eq(devotionals.id, existing.id));
    } else {
      await db.insert(devotionals).values({
        title,
        slug,
        type: "challenge",
        verse: item.verse,
        verseText: null,
        content: item.content,
        author: "Equipo Pastoral ICCI",
        date,
        image: null,
        isPublished: true,
      });
    }
  }

  console.log("Successfully seeded all 21 days of Ayuno de Daniel 2027!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
