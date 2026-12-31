import { expect, test } from "bun:test";
import { occurrences, readIcs } from "../docs/agenda.js";
import { day, fromIso, toIso } from "../docs/dates.js";

const from = day(2026, 0, 1), to = day(2028, 11, 31);
const dates = (rule: string, start: string, last = "2028-12-31") => [...occurrences(rule, fromIso(start), fromIso(last))].map(toIso);
const ics = (...events: string[]) => ["BEGIN:VCALENDAR", "X-WR-CALNAME:Famille\\, maison", "BEGIN:VTIMEZONE", "BEGIN:STANDARD", "DTSTART:19701025T030000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD", "END:VTIMEZONE", ...events.flatMap(e => ["BEGIN:VEVENT", ...e.split("|"), "END:VEVENT"]), "END:VCALENDAR"].join("\r\n");
const read = (...events: string[]) => readIcs(ics(...events), from, to, "Europe/Paris")!.items.map(i => [i.a, i.b, i.name, i.yearly ? "an" : "", i.short ? "rdv" : ""].filter(Boolean).join(" "));

test("la fin d'une journée entière est exclue, un rendez-vous reste sur son jour", () => {
  expect(read(
    "SUMMARY:Bretagne|DTSTART;VALUE=DATE:20270802|DTEND;VALUE=DATE:20270821", "SUMMARY:Dentiste|DTSTART;TZID=Europe/Paris:20270312T190000|DTEND;TZID=Europe/Paris:20270312T193000",
    "SUMMARY:Réveillon|DTSTART;TZID=Europe/Paris:20271231T200000|DTEND;TZID=Europe/Paris:20280101T030000", "SUMMARY:Week-end|DTSTART;TZID=Europe/Paris:20270604T180000|DTEND;TZID=Europe/Paris:20270606T200000",
    "SUMMARY:Sans fin|DTSTART;VALUE=DATE:20270401", "SUMMARY:Outlook|DTSTART;TZID=Romance Standard Time:20270510T000000|DTEND;TZID=Romance Standard Time:20270512T000000",
  )).toEqual(["2027-03-12 2027-03-12 Dentiste rdv", "2027-04-01 2027-04-01 Sans fin", "2027-05-10 2027-05-11 Outlook", "2027-06-04 2027-06-06 Week-end", "2027-08-02 2027-08-20 Bretagne", "2027-12-31 2027-12-31 Réveillon rdv"]);
});

test("un rendez-vous d'un autre fuseau tombe sur le jour d'ici", () => {
  expect(read("SUMMARY:Vol|DTSTART;TZID=America/New_York:20270115T200000|DURATION:PT1H", "SUMMARY:UTC été|DTSTART:20270714T223000Z|DTEND:20270714T230000Z")).toEqual(["2027-01-16 2027-01-16 Vol rdv", "2027-07-15 2027-07-15 UTC été rdv"]);
});

test("répétitions courantes", () => {
  expect(dates("FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4", "2027-01-05")).toEqual(["2027-01-05", "2027-01-07", "2027-01-12", "2027-01-14"]);
  expect(dates("FREQ=WEEKLY;INTERVAL=2;BYDAY=SU;WKST=SU;COUNT=3", "2027-01-06")).toEqual(["2027-01-17", "2027-01-31", "2027-02-14"]);
  expect(dates("FREQ=MONTHLY;BYDAY=1WE;COUNT=3", "2027-01-06")).toEqual(["2027-01-06", "2027-02-03", "2027-03-03"]);
  expect(dates("FREQ=MONTHLY;BYDAY=-1FR", "2027-01-29", "2027-03-31")).toEqual(["2027-01-29", "2027-02-26", "2027-03-26"]);
  expect(dates("FREQ=MONTHLY", "2027-01-31", "2027-05-31")).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  expect(dates("FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=2", "2027-01-31")).toEqual(["2027-01-31", "2027-02-28"]);
  expect(dates("FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=2", "2027-01-29")).toEqual(["2027-01-29", "2027-02-26"]);
  expect(dates("FREQ=YEARLY;BYMONTH=5;BYDAY=-1SU", "2026-05-31")).toEqual(["2026-05-31", "2027-05-30", "2028-05-28"]);
  expect(dates("FREQ=DAILY;INTERVAL=10;COUNT=3", "2027-01-01")).toEqual(["2027-01-01", "2027-01-11", "2027-01-21"]);
  expect(dates("FREQ=MONTHLY;BYMONTHDAY=30;BYMONTH=2", "2027-01-30")).toEqual([]); // une règle impossible s'arrête quand même
  expect(dates("FREQ=HOURLY", "2027-01-01")).toEqual(["2027-01-01"]);
});

test("dates exclues, déplacées, annulées, et fin de répétition", () => {
  expect(read(
    "UID:y|SUMMARY:Yoga|DTSTART;TZID=Europe/Paris:20270105T190000|DTEND;TZID=Europe/Paris:20270105T200000|RRULE:FREQ=WEEKLY;UNTIL=20270202T180000Z|EXDATE;TZID=Europe/Paris:20270112T190000",
    "UID:y|SUMMARY:Yoga jeudi|RECURRENCE-ID;TZID=Europe/Paris:20270119T190000|DTSTART;TZID=Europe/Paris:20270121T190000|DTEND;TZID=Europe/Paris:20270121T200000",
    "UID:y|SUMMARY:Yoga|STATUS:CANCELLED|RECURRENCE-ID:20270126T180000Z|DTSTART;TZID=Europe/Paris:20270126T190000",
  )).toEqual(["2027-01-05 2027-01-05 Yoga rdv", "2027-01-21 2027-01-21 Yoga jeudi rdv", "2027-02-02 2027-02-02 Yoga rdv"]);
});

test("un anniversaire vaut pour toutes les années, même sans année de naissance", () => {
  expect(read("SUMMARY:Léa|DTSTART;VALUE=DATE:19900312|DTEND;VALUE=DATE:19900313|RRULE:FREQ=YEARLY", "SUMMARY:Tom|DTSTART;VALUE=DATE:16041005|RRULE:FREQ=YEARLY;INTERVAL=1;BYMONTH=10;BYMONTHDAY=5")).toEqual(["1904-10-05 1904-10-05 Tom an", "1990-03-12 1990-03-12 Léa an"]);
});

test("nom de l'agenda, lignes repliées, rappels ignorés, autre fichier refusé", () => {
  const text = ics("SUMMARY:Vacances \r\n chez Mamie\\, à|BEGIN:VALARM|SUMMARY:Rappel|DTSTART:20200101T000000Z|END:VALARM|DTSTART;VALUE=DATE:20270410");
  const got = readIcs(text, from, to)!;
  expect([got.name, got.items.length, got.items[0].name]).toEqual(["Famille, maison", 1, "Vacances chez Mamie, à"]);
  expect(readIcs("<html>", from, to)).toBeNull();
});
