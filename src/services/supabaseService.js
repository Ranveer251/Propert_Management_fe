import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import imageCompression from 'browser-image-compression';
import { supabaseConfig, backblazeConfig, compressionConfig, fileLimits } from '../supabase-config';

// Initialize Supabase client
const supabase = createClient(supabaseConfig.url, supabaseConfig.anonKey);

// Initialize Backblaze B2 (S3-compatible) client
const b2Client = new S3Client({
  endpoint: `https://${backblazeConfig.endpoint}`,
  region: 'us-west-001', // Backblaze doesn't use regions, but SDK requires it
  credentials: {
    accessKeyId: backblazeConfig.keyId,
    secretAccessKey: backblazeConfig.applicationKey,
  },
});

// ===== COMPRESSION FUNCTIONS =====

export const compressImage = async (file) => {
  try {
    console.log(`Original image size: ${(file.size / 1024 / 1024).toFixed(2)} MB`);
    
    const options = {
      ...compressionConfig.images,
      fileType: 'image/webp', // Convert to WebP for best compression
    };

    const compressedFile = await imageCompression(file, options);
    console.log(`Compressed image size: ${(compressedFile.size / 1024 / 1024).toFixed(2)} MB`);
    
    return {
      file: compressedFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
      savings: ((1 - compressedFile.size / file.size) * 100).toFixed(1),
    };
  } catch (error) {
    console.error('Image compression error:', error);
    throw error;
  }
};

export const checkVideoSize = (file) => {
  const sizeMB = file.size / 1024 / 1024;
  if (sizeMB > compressionConfig.videos.maxSizeMB) {
    return {
      warning: true,
      message: `Video is ${sizeMB.toFixed(1)}MB. Consider compressing it before upload using HandBrake or similar tools.`,
      sizeMB,
    };
  }
  return { warning: false, sizeMB };
};

export const checkPDFSize = (file) => {
  const sizeMB = file.size / 1024 / 1024;
  if (sizeMB > compressionConfig.pdfs.maxSizeMB) {
    return {
      warning: true,
      message: `PDF is ${sizeMB.toFixed(1)}MB. Consider compressing it using Adobe Acrobat or online tools.`,
      sizeMB,
    };
  }
  return { warning: false, sizeMB };
};

// ===== BACKBLAZE B2 STORAGE FUNCTIONS =====

export const uploadToB2 = async (file, folder, propertyId, onProgress) => {
  try {
    const fileName = `${folder}/${propertyId}/${Date.now()}_${file.name}`;
    
    const command = new PutObjectCommand({
      Bucket: backblazeConfig.bucketName,
      Key: fileName,
      Body: file,
      ContentType: file.type,
    });

    await b2Client.send(command);
    
    // Generate a pre-signed URL for private access (valid for 1 year)
    const getCommand = new GetObjectCommand({
      Bucket: backblazeConfig.bucketName,
      Key: fileName,
    });
    
    const signedUrl = await getSignedUrl(b2Client, getCommand, { expiresIn: 31536000 }); // 1 year
    
    return {
      url: signedUrl,
      fileName,
      size: file.size,
      type: file.type,
    };
  } catch (error) {
    console.error('B2 upload error:', error);
    throw error;
  }
};

export const deleteFromB2 = async (fileName) => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: backblazeConfig.bucketName,
      Key: fileName,
    });
    
    await b2Client.send(command);
    return true;
  } catch (error) {
    console.error('B2 delete error:', error);
    throw error;
  }
};

// ===== SUPABASE DATABASE FUNCTIONS =====

// Create properties table (run this once in Supabase SQL editor):
/*
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE properties (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  sub_type TEXT NOT NULL,
  bhk_type TEXT,
  bathrooms TEXT,
  location TEXT NOT NULL,
  area TEXT NOT NULL,
  area_unit TEXT,
  area_value TEXT,
  area_display TEXT,
  dimensions JSONB,
  price TEXT,
  price_value NUMERIC,
  price_display TEXT,
  description TEXT NOT NULL,
  primary_agent JSONB,
  sub_agents JSONB,
  owner JSONB,
  email TEXT,
  images JSONB,
  videos JSONB,
  pdfs JSONB,
  featured BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'available',
  amenities TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create index only for type (most common filter)
CREATE INDEX idx_properties_type ON properties(type);
*/

export const fetchProperties = async () => {
  try {
    const { data, error } = await supabase
      .from('properties')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('Fetch properties error:', error);
    throw error;
  }
};

export const createProperty = async (propertyData) => {
  try {
    const { data, error } = await supabase
      .from('properties')
      .insert([{
        name: propertyData.name,
        type: propertyData.type,
        sub_type: propertyData.subType,
        bhk_type: propertyData.bhkType,
        bathrooms: propertyData.bathrooms,
        location: propertyData.location,
        area: propertyData.area,
        area_unit: propertyData.areaUnit,
        area_value: propertyData.areaValue,
        area_display: propertyData.areaDisplay,
        dimensions: propertyData.dimensions,
        price: propertyData.price,
        price_value: propertyData.priceValue,
        price_display: propertyData.priceDisplay,
        description: propertyData.description,
        primary_agent: propertyData.primaryAgent,
        sub_agents: propertyData.subAgents,
        owner: propertyData.owner,
        email: propertyData.email,
        images: propertyData.images,
        videos: propertyData.videos,
        pdfs: propertyData.pdfs,
        featured: propertyData.featured,
        status: propertyData.status,
        amenities: propertyData.amenities,
      }])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Create property error:', error);
    throw error;
  }
};

export const updateProperty = async (id, propertyData) => {
  try {
    const { data, error } = await supabase
      .from('properties')
      .update({
        name: propertyData.name,
        type: propertyData.type,
        sub_type: propertyData.subType,
        bhk_type: propertyData.bhkType,
        bathrooms: propertyData.bathrooms,
        location: propertyData.location,
        area: propertyData.area,
        area_unit: propertyData.areaUnit,
        area_value: propertyData.areaValue,
        area_display: propertyData.areaDisplay,
        dimensions: propertyData.dimensions,
        price: propertyData.price,
        price_value: propertyData.priceValue,
        price_display: propertyData.priceDisplay,
        description: propertyData.description,
        primary_agent: propertyData.primaryAgent,
        sub_agents: propertyData.subAgents,
        owner: propertyData.owner,
        email: propertyData.email,
        images: propertyData.images,
        videos: propertyData.videos,
        pdfs: propertyData.pdfs,
        featured: propertyData.featured,
        status: propertyData.status,
        amenities: propertyData.amenities,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (error) {
    console.error('Update property error:', error);
    throw error;
  }
};

export const deleteProperty = async (id) => {
  try {
    const { error } = await supabase
      .from('properties')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (error) {
    console.error('Delete property error:', error);
    throw error;
  }
};

// ===== COMBINED UPLOAD FUNCTION =====

export const uploadPropertyFiles = async (property, onProgress) => {
  try {
    const propertyId = property.id || Date.now().toString();
    const uploadedFiles = {
      images: [],
      videos: [],
      pdfs: [],
    };

    // Upload and compress images
    if (property.images && property.images.length > 0) {
      for (let i = 0; i < property.images.length; i++) {
        onProgress?.({ type: 'image', current: i + 1, total: property.images.length });
        
        const imageFile = property.images[i];
        
        // If it's a base64 string, convert to File
        let file = imageFile;
        if (typeof imageFile === 'string' && imageFile.startsWith('data:')) {
          const response = await fetch(imageFile);
          const blob = await response.blob();
          file = new File([blob], `image_${i}.jpg`, { type: 'image/jpeg' });
        }

        // Compress image
        const { file: compressedFile } = await compressImage(file);
        
        // Upload to B2
        const uploadResult = await uploadToB2(compressedFile, 'images', propertyId);
        uploadedFiles.images.push(uploadResult);
      }
    }

    // Upload videos (with size check)
    if (property.videos && property.videos.length > 0) {
      for (let i = 0; i < property.videos.length; i++) {
        onProgress?.({ type: 'video', current: i + 1, total: property.videos.length });
        
        const videoFile = property.videos[i];
        const sizeCheck = checkVideoSize(videoFile);
        
        if (sizeCheck.warning) {
          console.warn(sizeCheck.message);
        }

        const uploadResult = await uploadToB2(videoFile, 'videos', propertyId);
        uploadedFiles.videos.push(uploadResult);
      }
    }

    // Upload PDFs (with size check)
    if (property.pdfs && property.pdfs.length > 0) {
      for (let i = 0; i < property.pdfs.length; i++) {
        onProgress?.({ type: 'pdf', current: i + 1, total: property.pdfs.length });
        
        const pdfFile = property.pdfs[i];
        const sizeCheck = checkPDFSize(pdfFile);
        
        if (sizeCheck.warning) {
          console.warn(sizeCheck.message);
        }

        const uploadResult = await uploadToB2(pdfFile, 'pdfs', propertyId);
        uploadedFiles.pdfs.push(uploadResult);
      }
    }

    return uploadedFiles;
  } catch (error) {
    console.error('Upload property files error:', error);
    throw error;
  }
};

export default supabase;