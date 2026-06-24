import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resourcesFilePath = path.join(__dirname, "../data/resources.json");
const usersFilePath = path.join(__dirname, "../data/users.json");

async function migrateResources() {
  try {
    console.log("Starting resources provider migration...");

    // Read resources and users data
    const resourcesData = JSON.parse(fs.readFileSync(resourcesFilePath, "utf8"));
    const usersData = JSON.parse(fs.readFileSync(usersFilePath, "utf8"));

    let migratedCount = 0;

    const migratedResources = resourcesData.map((resource) => {
      // Always process resources to ensure provider is in users array
      console.log(`Processing resource ${resource.id}...`);

      const newResource = { ...resource };
      const users = newResource.users || [];

      // Find provider user from old provider field or use creator
      let providerUser = null;

      // Check if there's already a provider in users array
      const existingProvider = users.find((u) => u.role === "provider");
      if (existingProvider) {
        console.log(
          `Resource ${resource.id} already has provider: ${existingProvider.username}`
        );
        return resource; // Already migrated
      }

      if (resource.provider) {
        const user = usersData.find((u) => u.id === resource.provider);
        if (user) {
          providerUser = {
            userId: user.id,
            role: "provider",
            username: user.username || user.name || user.email,
            email: user.email,
            addedAt: resource.createdAt || new Date().toISOString(),
          };
        }
      }

      // If no provider found from provider field, use creatorId as provider
      if (!providerUser && resource.creatorId) {
        const creator = usersData.find((u) => u.id === resource.creatorId);
        if (creator) {
          providerUser = {
            userId: creator.id,
            role: "provider",
            username: creator.username || creator.name || creator.email,
            email: creator.email,
            addedAt: resource.createdAt || new Date().toISOString(),
          };
        }
      }

      // If still no provider, use creator email as fallback
      if (!providerUser && resource.creatorEmail) {
        const creatorByEmail = usersData.find(
          (u) => u.email === resource.creatorEmail
        );
        if (creatorByEmail) {
          providerUser = {
            userId: creatorByEmail.id,
            role: "provider",
            username:
              creatorByEmail.username ||
              creatorByEmail.name ||
              creatorByEmail.email,
            email: creatorByEmail.email,
            addedAt: resource.createdAt || new Date().toISOString(),
          };
        }
      }

      // Remove existing provider role from users array
      const nonProviderUsers = users.filter((u) => u.role !== "provider");

      // Add provider as first user - ensure every resource has a provider
      if (providerUser) {
        newResource.users = [providerUser, ...nonProviderUsers];
      } else {
        // If no provider found, try to create one from available data
        console.log(
          `Warning: No provider found for resource ${resource.id}, using fallback`
        );
        const fallbackProvider = {
          userId: resource.creatorId || "unknown",
          role: "provider",
          username: resource.creatorEmail || "Unknown Provider",
          email: resource.creatorEmail || "",
          addedAt: resource.createdAt || new Date().toISOString(),
        };
        newResource.users = [fallbackProvider, ...nonProviderUsers];
      }

      // Remove old provider fields
      delete newResource.provider;
      delete newResource.providerEmail;
      delete newResource.providerDisplayName;
      delete newResource.providerMaskingState;
      delete newResource.providerMasked;

      migratedCount++;
      console.log(
        `Migrated resource ${resource.id}: Provider is now ${
          providerUser?.username || "Unknown"
        }`
      );

      return newResource;
    });

    // Write back to file
    fs.writeFileSync(
      resourcesFilePath,
      JSON.stringify(migratedResources, null, 2)
    );

    console.log(`Migration completed! ${migratedCount} resources migrated.`);
    console.log(
      "Provider fields removed and provider role moved to users array."
    );
  } catch (error) {
    console.error("Migration failed:", error);
    process.exit(1);
  }
}

// Run migration
migrateResources();
