// Sample data for trying the app: users in every role, teams, clients,
// projects, tasks in every workflow state, finance records and messages.
//
//   npm run seed          add the sample data (refuses if it is already there)
//   npm run seed:fresh    remove the previous sample data, then add it again
//   npm run seed:clear    remove the sample data only
//
// Everything created is recorded in the `seed_runs` collection, so clearing
// removes exactly the sample records and never touches your own data.
// Sample users sign in with SEED_PASSWORD (default below).
import dotenv from "dotenv";
import mongoose from "mongoose";
import Client from "../models/clientModel.js";
import Finance from "../models/financeModel.js";
import Message from "../models/messageModel.js";
import Notice from "../models/notis.js";
import PayProfile from "../models/payProfileModel.js";
import Payroll from "../models/payrollModel.js";
import Project from "../models/projectModel.js";
import Task from "../models/taskModel.js";
import Team from "../models/teamModel.js";
import User from "../models/userModel.js";

dotenv.config();

const PASSWORD = process.env.SEED_PASSWORD || "Demo@12345";
const DOMAIN = "demo.taskme.local";
const RUN_ID = "sample-data";

const mode = process.argv.includes("--clear")
  ? "clear"
  : process.argv.includes("--fresh")
  ? "fresh"
  : "seed";

const day = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(Date.now() - n * day);
const daysFromNow = (n) => new Date(Date.now() + n * day);

const MODELS = { User, Team, Client, Project, Task, Finance, Message, Notice, PayProfile, Payroll };

/* ------------------------------------------------------------------ */

const clear = async () => {
  const runs = mongoose.connection.db.collection("seed_runs");
  const run = await runs.findOne({ _id: RUN_ID });
  if (!run) {
    console.log("No sample data to remove.");
    return;
  }
  for (const [name, ids] of Object.entries(run.ids)) {
    if (!ids.length || !MODELS[name]) continue;
    const res = await MODELS[name].deleteMany({ _id: { $in: ids } });
    console.log(`Removed ${res.deletedCount} ${name.toLowerCase()} record(s).`);
  }
  // Remove references from records that are not sample data.
  await User.updateMany({}, { $pull: { tasks: { $in: run.ids.Task || [] } } });
  await User.updateMany({ team: { $in: run.ids.Team } }, { $set: { team: null } });
  await Notice.deleteMany({ task: { $in: run.ids.Task } });
  await runs.deleteOne({ _id: RUN_ID });
};

/* ------------------------------------------------------------------ */

const seed = async () => {
  const runs = mongoose.connection.db.collection("seed_runs");
  if (await runs.findOne({ _id: RUN_ID })) {
    console.log("Sample data is already loaded. Use `npm run seed:fresh` to reload it.");
    process.exitCode = 1;
    return;
  }

  const created = Object.fromEntries(Object.keys(MODELS).map((k) => [k, []]));
  // Saved even if seeding fails part-way, so `seed:clear` can undo it.
  try {
    await buildData(created);
  } finally {
    if (Object.values(created).some((ids) => ids.length)) {
      await runs.updateOne({ _id: RUN_ID }, { $set: { createdAt: new Date(), ids: created } }, { upsert: true });
    }
  }
};

const buildData = async (created) => {
  const track = (name, docs) => {
    [].concat(docs).forEach((d) => created[name].push(d._id));
    return docs;
  };

  // The first existing admin reviews tasks; create a sample one if none.
  let admin = await User.findOne({ accessRole: "admin", isActive: true });
  if (!admin) {
    admin = track(
      "User",
      await User.create({
        name: "Demo Admin",
        email: `admin@${DOMAIN}`,
        password: PASSWORD,
        title: "Operations Director",
        role: "Admin",
        accessRole: "admin",
      })
    );
  }

  // ---- Users -------------------------------------------------------
  const person = async (name, accessRole, title, role, extra = {}) => {
    const email = `${name.split(" ")[0].toLowerCase()}@${DOMAIN}`;
    // User.create (not insertMany) so the password is hashed.
    return track(
      "User",
      await User.create({ name, email, password: PASSWORD, accessRole, title, role, ...extra })
    );
  };

  const amina = await person("Amina Hassan", "manager", "Web Lead", "Manager", { phone: "+252 61 555 0101" });
  const omar = await person("Omar Farah", "manager", "Mobile Lead", "Manager", { phone: "+252 61 555 0102" });
  const hodan = await person("Hodan Warsame", "staff", "Frontend Developer", "Developer");
  const abdi = await person("Abdi Nur", "staff", "Backend Developer", "Developer");
  const faisal = await person("Faisal Jama", "staff", "UI Designer", "Designer");
  const sahra = await person("Sahra Osman", "staff", "Mobile Developer", "Developer");
  const yusuf = await person("Yusuf Aden", "staff", "QA Engineer", "Tester");
  const muna = await person("Muna Ibrahim", "finance", "Accountant", "Finance", { phone: "+252 61 555 0108" });

  // ---- Teams -------------------------------------------------------
  const webTeam = track("Team", await Team.create({ name: "Web Team", description: "Websites and web portals", manager: amina._id }));
  const mobileTeam = track("Team", await Team.create({ name: "Mobile Team", description: "iOS and Android apps", manager: omar._id }));
  await User.updateMany({ _id: { $in: [amina, hodan, abdi, faisal].map((u) => u._id) } }, { team: webTeam._id });
  await User.updateMany({ _id: { $in: [omar, sahra, yusuf].map((u) => u._id) } }, { team: mobileTeam._id });

  // ---- Clients (fictional) -----------------------------------------
  const client = (name, company, extra) =>
    Client.create({ name, company, email: `${name.split(" ")[0].toLowerCase()}@client.${DOMAIN}`, ...extra });
  const [logistics, clinic, foundation, travel] = track("Client", await Promise.all([
    client("Badbaado Logistics", "Badbaado Logistics Ltd", { phone: "+252 61 700 1001", address: "Mogadishu" }),
    client("Nuura Clinic", "Nuura Health Group", { phone: "+252 61 700 1002", address: "Hargeisa" }),
    client("Daryeel Foundation", "Daryeel Foundation", { phone: "+252 61 700 1003", notes: "Non-profit; invoices quarterly." }),
    client("Sahan Travel", "Sahan Travel & Tours", { phone: "+252 61 700 1004", address: "Garowe" }),
  ]));

  // ---- Projects ----------------------------------------------------
  const project = (data) => Project.create({ createdBy: admin._id, ...data });
  const [portal, booking, website, crm] = track("Project", await Promise.all([
    project({ name: "Logistics Tracking Portal", description: "Customer portal to track shipments in real time.", status: "active", budget: 12000, client: logistics._id, team: webTeam._id, startDate: daysAgo(60), endDate: daysFromNow(45) }),
    project({ name: "Clinic Booking App", description: "Mobile app for booking and managing appointments.", status: "active", budget: 8000, client: clinic._id, team: mobileTeam._id, startDate: daysAgo(40), endDate: daysFromNow(30) }),
    project({ name: "Foundation Website Redesign", description: "New donation-focused website.", status: "completed", budget: 4500, client: foundation._id, team: webTeam._id, startDate: daysAgo(150), endDate: daysAgo(20) }),
    project({ name: "Travel Agency CRM", description: "Bookings and customer CRM. Scoping in progress.", status: "planning", budget: 15000, client: travel._id, startDate: daysFromNow(10), endDate: daysFromNow(120) }),
  ]));

  // ---- Tasks -------------------------------------------------------
  // state: pending | rejected | todo | progress | awaiting | returned | accepted
  const task = async ({ title, project, team, by, state, priority = "normal", due, ageDays = 10, description, subTasks = [] }) => {
    const start = daysAgo(ageDays);
    const review = (status, note = "", offset = 1) => ({ status, by: admin._id, at: new Date(start.getTime() + offset * day), note });
    const doc = {
      title,
      description,
      project: project._id,
      team: team.map((u) => u._id),
      createdBy: by._id,
      priority,
      date: start,
      dueDate: due === undefined ? null : due >= 0 ? daysFromNow(due) : daysAgo(-due),
      stage: "todo",
      approval: by._id.equals(admin._id) ? review("approved", "", 0) : review("approved"),
      acceptance: { status: "none" },
      subTasks,
      activities: [{ type: "assigned", activity: `Task created by ${by.name}.`, by: by._id, date: start }],
    };
    const act = (type, activity, who, offset) => doc.activities.push({ type, activity, by: who._id, date: new Date(start.getTime() + offset * day) });
    const worker = team[0];

    if (state === "pending") {
      doc.approval = { status: "pending" };
    } else if (state === "rejected") {
      doc.approval = review("rejected", "Please split this into smaller tasks and add acceptance criteria.");
      act("rejected", "Task rejected: Please split this into smaller tasks and add acceptance criteria.", admin, 1);
    } else {
      if (!by._id.equals(admin._id)) act("approved", "Task approved.", admin, 1);
      if (["progress", "awaiting", "returned", "accepted"].includes(state)) {
        doc.stage = "in progress";
        act("in progress", "Status changed to in progress.", worker, 2);
      }
      if (state === "returned") {
        act("completed", "Status changed to completed.", worker, 4);
        doc.acceptance = review("returned", "Works on desktop but the layout breaks on mobile. Please fix.", 5);
        act("returned", "Work returned: Works on desktop but the layout breaks on mobile. Please fix.", admin, 5);
      }
      if (["awaiting", "accepted"].includes(state)) {
        doc.stage = "completed";
        doc.acceptance = { status: "awaiting" };
        act("completed", "Status changed to completed.", worker, 4);
      }
      if (state === "accepted") {
        doc.acceptance = review("accepted", "Great work.", 5);
        act("accepted", "Work accepted. Great work.", admin, 5);
      }
    }
    const t = track("Task", await Task.create(doc));
    await User.updateMany({ _id: { $in: doc.team } }, { $addToSet: { tasks: t._id } });
    return t;
  };

  const sub = (title, tag, isCompleted, ageDays) => ({ title, tag, isCompleted, date: daysAgo(ageDays) });

  // Logistics portal (Web Team) — a bit of everything
  await task({ title: "Design shipment tracking dashboard", project: portal, team: [faisal], by: amina, state: "accepted", priority: "high", due: -10, ageDays: 40 });
  await task({ title: "Build login and account pages", project: portal, team: [hodan], by: amina, state: "accepted", priority: "high", due: -5, ageDays: 35 });
  await task({ title: "Shipments REST API", project: portal, team: [abdi], by: amina, state: "awaiting", priority: "critical", due: 2, ageDays: 20,
    description: "Endpoints to list, filter and view shipments.",
    subTasks: [sub("List and filter endpoint", "api", true, 15), sub("Shipment detail endpoint", "api", true, 12), sub("Pagination", "api", true, 8)] });
  await task({ title: "Live map of vehicles", project: portal, team: [hodan, abdi], by: amina, state: "progress", priority: "high", due: 7, ageDays: 12,
    subTasks: [sub("Map component", "frontend", true, 8), sub("Websocket feed", "backend", false, 6)] });
  await task({ title: "Responsive layout for tablets", project: portal, team: [hodan], by: amina, state: "returned", priority: "medium", due: 3, ageDays: 14 });
  await task({ title: "Email alerts for delayed shipments", project: portal, team: [abdi], by: amina, state: "pending", priority: "medium", due: 14, ageDays: 1,
    description: "Send an email when a shipment is more than 24h late." });
  await task({ title: "Rewrite everything in a new framework", project: portal, team: [hodan, faisal], by: amina, state: "rejected", priority: "low", ageDays: 6 });
  await task({ title: "Customer onboarding guide", project: portal, team: [faisal], by: amina, state: "todo", priority: "normal", due: 20, ageDays: 3 });

  // Clinic booking app (Mobile Team)
  await task({ title: "Appointment booking flow", project: booking, team: [sahra], by: omar, state: "accepted", priority: "high", due: -3, ageDays: 30 });
  await task({ title: "Doctor availability calendar", project: booking, team: [sahra], by: omar, state: "progress", priority: "high", due: -1, ageDays: 15 });
  await task({ title: "SMS reminders", project: booking, team: [sahra], by: omar, state: "todo", priority: "medium", due: 12, ageDays: 4 });
  await task({ title: "Test booking flow on Android devices", project: booking, team: [yusuf], by: omar, state: "awaiting", priority: "medium", due: 1, ageDays: 9,
    subTasks: [sub("Samsung A-series", "qa", true, 5), sub("Tecno / Infinix", "qa", true, 4)] });
  await task({ title: "Payment with mobile money", project: booking, team: [sahra, yusuf], by: omar, state: "pending", priority: "critical", due: 25, ageDays: 2 });
  await task({ title: "Fix crash on login screen", project: booking, team: [yusuf], by: admin, state: "progress", priority: "critical", due: 0, ageDays: 2 });

  // Foundation website (completed project)
  for (const [title, who] of [
    ["Homepage and donation banner", hodan],
    ["Donation checkout", abdi],
    ["Brand refresh and illustrations", faisal],
    ["Launch checklist", hodan],
  ]) {
    await task({ title, project: website, team: [who], by: amina, state: "accepted", priority: "medium", due: -25, ageDays: 90 });
  }

  // CRM (planning)
  await task({ title: "Gather requirements from Sahan Travel", project: crm, team: [amina], by: admin, state: "todo", priority: "high", due: 9, ageDays: 1 });

  // ---- Finance -----------------------------------------------------
  const money = (type, amount, category, description, ageDays, project, clientDoc) => ({
    type, amount, category, description, date: daysAgo(ageDays), project: project?._id ?? null, client: clientDoc?._id ?? null, createdBy: muna._id,
  });
  track("Finance", await Finance.insertMany([
    money("income", 2250, "Invoice", "Deposit (50%)", 150, website, foundation),
    money("income", 2250, "Invoice", "Final payment", 18, website, foundation),
    money("income", 4000, "Invoice", "Milestone 1 - design and accounts", 55, portal, logistics),
    money("income", 4000, "Invoice", "Milestone 2 - shipments API", 10, portal, logistics),
    money("income", 3000, "Invoice", "Deposit", 38, booking, clinic),
    money("income", 1500, "Consulting", "Requirements workshop", 5, crm, travel),
    money("expense", 600, "Hosting", "Cloud servers (6 months)", 120, portal),
    money("expense", 240, "Software", "Design tool licences", 100),
    money("expense", 350, "Hosting", "Database cluster", 45, portal),
    money("expense", 180, "Software", "Maps API usage", 20, portal),
    money("expense", 99, "Software", "Apple developer account", 35, booking),
    money("expense", 25, "Software", "Google Play developer account", 35, booking),
    money("expense", 400, "Devices", "Android test phones", 28, booking),
    money("expense", 1200, "Office", "Office rent - month 1", 150),
    money("expense", 1200, "Office", "Office rent - month 2", 120),
    money("expense", 1200, "Office", "Office rent - month 3", 90),
    money("expense", 1200, "Office", "Office rent - month 4", 60),
    money("expense", 1200, "Office", "Office rent - month 5", 30),
    money("expense", 1200, "Office", "Office rent - month 6", 1),
    money("expense", 300, "Internet", "Fibre internet (quarter)", 75),
    money("expense", 300, "Internet", "Fibre internet (quarter)", 2),
  ]));

  // ---- Messages ----------------------------------------------------
  const msg = (sender, receiver, subject, content, ageDays, read = true, isBroadcast = false) => ({
    sender: sender._id, receiver: receiver._id, subject, content, isBroadcast,
    createdAt: daysAgo(ageDays), readAt: read ? daysAgo(ageDays) : null,
  });
  const allSample = [amina, omar, hodan, abdi, faisal, sahra, yusuf, muna];
  track("Message", await Message.insertMany([
    msg(hodan, amina, "Live map", "The websocket feed is almost ready. I need the vehicle IDs from Abdi to finish.", 2, false),
    msg(amina, hodan, "Re: Live map", "Thanks Hodan, I have asked Abdi to share them today.", 1, false),
    msg(yusuf, omar, "Login crash", "I can reproduce the crash on Android 11 only. Logs attached in the task.", 1, false),
    msg(muna, admin, "Invoices", "Milestone 2 for Badbaado has been paid. Nuura's deposit is in.", 3, false),
    ...allSample.map((u) =>
      msg(admin, u, "Welcome to Itqan TS", "Hi everyone - all our work now goes through Itqan TS. Managers create tasks, I review them, and you can track progress per project.", 7, u !== hodan, true)
    ),
  ]));

  // ---- Payroll -----------------------------------------------------
  // Salaries for every sample user, the last two months paid (each booked as
  // a Salaries expense, like the app does) and this month as a draft.
  const pay = [
    [amina, 1400, [["Transport", 100], ["Phone", 30]], [["Pension", 70]], "bank", "Salaam Bank 0012-4471"],
    [omar, 1400, [["Transport", 100], ["Phone", 30]], [["Pension", 70]], "bank", "Premier Bank 2231-0098"],
    [hodan, 950, [["Transport", 60]], [["Pension", 48]], "mobile money", "+252 61 555 0103"],
    [abdi, 1000, [["Transport", 60]], [["Pension", 50], ["Laptop loan", 80]], "mobile money", "+252 61 555 0104"],
    [faisal, 850, [["Transport", 60]], [["Pension", 43]], "mobile money", "+252 61 555 0105"],
    [sahra, 950, [["Transport", 60]], [["Pension", 48]], "mobile money", "+252 61 555 0106"],
    [yusuf, 700, [["Transport", 60]], [["Pension", 35]], "cash", ""],
    [muna, 1100, [["Transport", 80]], [["Pension", 55]], "bank", "Salaam Bank 0012-9810"],
  ];
  const lines = (list) => list.map(([name, amount]) => ({ name, amount }));
  track("PayProfile", await PayProfile.insertMany(pay.map(([u, baseSalary, a, d, paymentMethod, accountNumber]) => ({
    user: u._id, baseSalary, allowances: lines(a), deductions: lines(d), paymentMethod, accountNumber,
  }))));

  const items = pay.map(([u, baseSalary, a, d, paymentMethod, accountNumber]) => ({
    user: u._id, name: u.name, title: u.title, paymentMethod, accountNumber, baseSalary, allowances: lines(a), deductions: lines(d),
  }));
  const monthStart = (back) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - back); return d; };
  const periodOf = (d) => d.toISOString().slice(0, 7);

  for (const back of [2, 1, 0]) {
    const start = monthStart(back);
    const period = periodOf(start);
    if (await Payroll.exists({ period })) continue; // never touch a real payroll
    const run = new Payroll({ period, createdBy: muna._id, items: items.map((i) => ({ ...i })) });
    if (back === 1) {
      run.items.find((i) => i.user.equals(hodan._id)).bonus = 150;
      run.items.find((i) => i.user.equals(hodan._id)).note = "Bonus for the portal login release";
      run.items.find((i) => i.user.equals(yusuf._id)).extraDeduction = 40;
      run.items.find((i) => i.user.equals(yusuf._id)).note = "2 days unpaid leave";
    }
    run.recalculate();
    if (back > 0) {
      const paidAt = new Date(start); paidAt.setUTCMonth(paidAt.getUTCMonth() + 1); paidAt.setUTCDate(0); // last day of month
      const at = (d) => new Date(paidAt.getTime() - d * day);
      run.status = "paid";
      run.submitted = { by: muna._id, at: at(3) };
      run.approved = { by: admin._id, at: at(2) };
      run.paid = { by: muna._id, at: paidAt };
      const [rec] = track("Finance", await Finance.insertMany([{
        type: "expense", amount: run.totals.net, category: "Salaries",
        description: `Payroll - ${start.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })} (${run.items.length} employees)`,
        date: paidAt, createdBy: muna._id,
      }]));
      run.financeRecord = rec._id;
    }
    track("Payroll", await run.save());
  }

  const count = (k) => created[k].length;
  console.log(`Sample data added: ${count("User")} users, ${count("Team")} teams, ${count("Client")} clients, ${count("Project")} projects, ${count("Task")} tasks, ${count("Finance")} finance records, ${count("Message")} messages, ${count("PayProfile")} salaries, ${count("Payroll")} payroll runs.`);
  console.log(`\nReviewing admin: ${admin.email}`);
  console.log(`Sample logins (password: ${PASSWORD}):`);
  for (const u of allSample) console.log(`  ${u.accessRole.padEnd(8)} ${u.email}`);
};

/* ------------------------------------------------------------------ */

try {
  await mongoose.connect(process.env.MONGODB_URI);
  if (mode === "clear" || mode === "fresh") await clear();
  if (mode === "seed" || mode === "fresh") await seed();
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
