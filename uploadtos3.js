const fs = require("fs");
const path = require("path");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;

// ---------- CONFIGURATION ----------
const LOCAL_FOLDER = "C:/Users/bhara/Desktop/Upload Files to s3 Bucket/data"; // Change this
const BUCKET_NAME = "maharashtra-survey-aug-2025";                   // Change this
const AWS_REGION = "ap-south-1";                             // Example: Mumbai

// Initialize S3 Client
const s3Client = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: "AKIARBDFAXWNI2GI3KWZ",      // Replace with your key
    secretAccessKey: "Wk8fbhjKIfDvBGLiQjsdoA1Hw58Bf54Jjv5csqnk",  // Replace with your secret
  },
});


// Output CSV path
const CSV_PATH = path.join(__dirname, "uploaded_files.csv");


// Initialize CSV Writer
const csvWriter = createCsvWriter({
  path: CSV_PATH,
  header: [
    { id: "fileName", title: "File Name" },
    { id: "s3Url", title: "S3 URL" },
  ],
  append: false, // Overwrite CSV on each run
});

let uploadedFiles = [];

/**
 * Upload a single file to S3
 */
const uploadFile = async (filePath, key) => {
  try {
    const fileStream = fs.createReadStream(filePath);

    const uploadParams = {
      Bucket: BUCKET_NAME,
      Key: key,
      Body: fileStream,
      ContentType: "image/jpeg", // You can set dynamically based on extension
    };

    await s3Client.send(new PutObjectCommand(uploadParams));

    const fileUrl = `https://${BUCKET_NAME}.s3.${AWS_REGION}.amazonaws.com/${key}`;

    console.log(`✅ Uploaded: ${filePath} → ${fileUrl}`);

    // Save mapping for CSV
    uploadedFiles.push({ fileName: path.basename(filePath), s3Url: fileUrl });

  } catch (error) {
    console.error(`❌ Failed to upload ${filePath}: ${error.message}`);
  }
};

/**
 * Recursively traverse folders and upload images
 */
const uploadFolder = async (folderPath, basePath = folderPath) => {
  const items = fs.readdirSync(folderPath);

  for (const item of items) {
    const fullPath = path.join(folderPath, item);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      // Go inside subfolder
      await uploadFolder(fullPath, basePath);
    } else {
      // Allow only images (jpg, jpeg, png, gif, webp)
      if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(item)) {
        console.log(`⏩ Skipping non-image: ${item}`);
        continue;
      }

      // Replace spaces with hyphens
      const cleanName = item.replace(/\s+/g, "-");
      const relativePath = path.relative(basePath, fullPath);
      const cleanRelativePath = relativePath.replace(item, cleanName);
      const s3Key = cleanRelativePath.replace(/\\/g, "/"); // Windows → S3 format

      await uploadFile(fullPath, s3Key);
    }
  }
};

/**
 * Main function
 */
const main = async () => {
  try {
    await uploadFolder(LOCAL_FOLDER);

    // Write CSV after all uploads are done
    await csvWriter.writeRecords(uploadedFiles);
    console.log(`\n📄 CSV generated successfully at: ${CSV_PATH}`);
  } catch (error) {
    console.error("⚠️ Error uploading files:", error);
  }
};

// Run script
main();