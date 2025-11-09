// API Client for communicating with backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

class ApiClient {
  constructor() {
    this.baseURL = API_BASE_URL;
  }

  // Helper method for making requests
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    
    // Get token from localStorage
    const token = localStorage.getItem('token');
    
    const config = {
      ...options,
      headers: {
        ...options.headers,
      },
    };

    // Add Authorization header if token exists
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }

    // Don't set Content-Type for FormData (browser will set it with boundary)
    if (!(options.body instanceof FormData)) {
      config.headers['Content-Type'] = 'application/json';
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        // If unauthorized, clear token and redirect to login
        if (response.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          window.location.reload();
        }
        throw new Error(data.error || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // GET request
  async get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  // POST request
  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  // PUT request
  async put(endpoint, data) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // DELETE request
  async delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

const apiClient = new ApiClient();

// ===== AUTH API METHODS =====

export const login = async (username, password) => {
  try {
    const response = await apiClient.post('/api/auth/login', { username, password });
    return response;
  } catch (error) {
    console.error('Error logging in:', error);
    throw error;
  }
};

export const logout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.reload();
};

export const isAuthenticated = () => {
  return !!localStorage.getItem('token');
};

export const getUser = () => {
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

// ===== PROPERTY API METHODS =====

export const fetchProperties = async () => {
  try {
    const response = await apiClient.get('/api/properties');
    return response.data || [];
  } catch (error) {
    console.error('Error fetching properties:', error);
    throw error;
  }
};

export const fetchPropertyById = async (id) => {
  try {
    const response = await apiClient.get(`/api/properties/${id}`);
    return response.data;
  } catch (error) {
    console.error('Error fetching property:', error);
    throw error;
  }
};

export const createProperty = async (propertyData) => {
  try {
    const response = await apiClient.post('/api/properties', propertyData);
    return response.data;
  } catch (error) {
    console.error('Error creating property:', error);
    throw error;
  }
};

export const updateProperty = async (id, propertyData) => {
  try {
    const response = await apiClient.put(`/api/properties/${id}`, propertyData);
    return response.data;
  } catch (error) {
    console.error('Error updating property:', error);
    throw error;
  }
};

export const deleteProperty = async (id) => {
  try {
    const response = await apiClient.delete(`/api/properties/${id}`);
    return response.success;
  } catch (error) {
    console.error('Error deleting property:', error);
    throw error;
  }
};

// ===== FILE UPLOAD API METHODS =====

export const uploadImages = async (images, propertyId, onProgress) => {
  try {
    const formData = new FormData();
    formData.append('propertyId', propertyId);
    
    // Convert base64 images to File objects if needed
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      
      if (typeof image === 'string' && image.startsWith('data:')) {
        // Convert base64 to File
        const response = await fetch(image);
        const blob = await response.blob();
        const file = new File([blob], `image_${i}.jpg`, { type: 'image/jpeg' });
        formData.append('images', file);
      } else if (image instanceof File) {
        formData.append('images', image);
      }
      
      // Report progress
      if (onProgress) {
        onProgress({ type: 'image', current: i + 1, total: images.length });
      }
    }

    const response = await apiClient.post('/api/upload/images', formData);
    return response.data || [];
  } catch (error) {
    console.error('Error uploading images:', error);
    throw error;
  }
};

export const uploadVideos = async (videos, propertyId, onProgress) => {
  try {
    const formData = new FormData();
    formData.append('propertyId', propertyId);
    
    for (let i = 0; i < videos.length; i++) {
      formData.append('videos', videos[i]);
      
      if (onProgress) {
        onProgress({ type: 'video', current: i + 1, total: videos.length });
      }
    }

    const response = await apiClient.post('/api/upload/videos', formData);
    return response.data || [];
  } catch (error) {
    console.error('Error uploading videos:', error);
    throw error;
  }
};

export const uploadPDFs = async (pdfs, propertyId, onProgress) => {
  try {
    const formData = new FormData();
    formData.append('propertyId', propertyId);
    
    for (let i = 0; i < pdfs.length; i++) {
      formData.append('pdfs', pdfs[i]);
      
      if (onProgress) {
        onProgress({ type: 'pdf', current: i + 1, total: pdfs.length });
      }
    }

    const response = await apiClient.post('/api/upload/pdfs', formData);
    return response.data || [];
  } catch (error) {
    console.error('Error uploading PDFs:', error);
    throw error;
  }
};

// Upload all files in one request
export const uploadAllFiles = async (files, propertyId, onProgress) => {
  try {
    const formData = new FormData();
    formData.append('propertyId', propertyId);
    
    // Add images
    if (files.images && files.images.length > 0) {
      for (let i = 0; i < files.images.length; i++) {
        const image = files.images[i];
        
        if (typeof image === 'string' && image.startsWith('data:')) {
          const response = await fetch(image);
          const blob = await response.blob();
          const file = new File([blob], `image_${i}.jpg`, { type: 'image/jpeg' });
          formData.append('images', file);
        } else if (image instanceof File) {
          formData.append('images', image);
        }
      }
    }
    
    // Add videos
    if (files.videos && files.videos.length > 0) {
      for (const video of files.videos) {
        formData.append('videos', video);
      }
    }
    
    // Add PDFs
    if (files.pdfs && files.pdfs.length > 0) {
      for (const pdf of files.pdfs) {
        formData.append('pdfs', pdf);
      }
    }

    const response = await apiClient.post('/api/upload/all', formData);
    return response.data || { images: [], videos: [], pdfs: [] };
  } catch (error) {
    console.error('Error uploading files:', error);
    throw error;
  }
};

export default apiClient;