/**
 * Fix Project Owner for P2
 * Changes Project Owner from behrad to saeed (the actual creator)
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectsPath = path.join(__dirname, "../data/projects.json");
const inboxPath = path.join(__dirname, "../data/inbox.json");

async function main() {
  // Read projects
  const projectsData = await fs.promises.readFile(projectsPath, "utf8");
  const projects = JSON.parse(projectsData);

  // Find P2
  const p2 = projects.find((p) => p.projectname === "P2");
  if (!p2) {
    console.error("Project P2 not found");
    return;
  }

  // Find Project Owner stakeholder
  const ownerStakeholder = p2.stakeholders?.find(
    (s) => s.role === "Project Owner"
  );
  if (!ownerStakeholder) {
    console.error("No Project Owner stakeholder found");
    return;
  }


  // Update to creator
  ownerStakeholder.userId = p2.creatorId;
  ownerStakeholder.email = p2.creatorEmail;
  ownerStakeholder.assignment.targetUserId = p2.creatorId;
  ownerStakeholder.assignment.targetEmail = p2.creatorEmail;


  // Save projects
  await fs.promises.writeFile(
    projectsPath,
    JSON.stringify(projects, null, 2)
  );

  // Update inbox items
  const inboxData = await fs.promises.readFile(inboxPath, "utf8");
  const inbox = JSON.parse(inboxData);

  // Find inbox items for this project/stakeholder
  let updatedCount = 0;
  for (const item of inbox) {
    if (
      item.itemId === p2.id &&
      item.type === "projectAssignment" &&
      item.role === "Project Owner"
    ) {
      item.toEmail = p2.creatorEmail;
      updatedCount++;
    }
  }

  if (updatedCount > 0) {
    await fs.promises.writeFile(inboxPath, JSON.stringify(inbox, null, 2));
  } else {
  }

}

main().catch(console.error);
