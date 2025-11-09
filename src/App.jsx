import React, { useState, useEffect } from 'react';
import { Search, Plus, Home, Building2, Edit2, Trash2, Share2, X, Filter, MapPin, Maximize2, Phone, Bed, Heart, LayoutGrid, ChevronLeft, Star, Bath, FileText, Video, Ruler, Loader2, AlertCircle, LogOut, Menu } from 'lucide-react';
import { 
  fetchProperties, 
  createProperty, 
  updateProperty, 
  deleteProperty,
  uploadAllFiles,
  logout
} from './services/apiClient';

const PROPERTY_TYPES = {
  residential: ['Villa', 'Standalone House', 'Flat', 'Apartment', 'Penthouse', 'Studio'],
  commercial: ['Office Space', 'Shop', 'Warehouse', 'Restaurant', 'Mall Space', 'Co-working'],
  plot: ['Residential Plot', 'Commercial Plot', 'Agricultural Land', 'Industrial Plot']
};

const BHK_OPTIONS = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5 BHK', '6+ BHK', 'Studio'];

const INDIAN_UNITS = {
  'Marla': 272.25,
  'Kanal': 5445,
  'Bigha': 27225,
  'Biswa': 1361.25,
  'Cent': 435.6,
  'Ground': 2400,
  'Guntha': 1089,
  'Katha': 720,
  'Acre': 43560,
  'Sq Yard': 9,
  'Sq Meter': 10.764
};

const AMENITIES = ['Pool', 'Gym', 'Parking', 'WiFi', 'Air Conditioning', 'Security', 'Garden', 'Elevator', 'Power Backup'];

// Price utility functions
const parsePriceToValue = (priceInput) => {
  if (!priceInput) return 0;
  
  const input = priceInput.toString().trim().toLowerCase();
  let cleaned = input.replace(/[,₹\s]/g, '');
  
  if (cleaned.includes('cr') || cleaned.includes('crore')) {
    const num = parseFloat(cleaned.replace(/[^0-9.]/g, ''));
    return num * 10000000;
  } else if (cleaned.includes('l') || cleaned.includes('lac') || cleaned.includes('lakh')) {
    const num = parseFloat(cleaned.replace(/[^0-9.]/g, ''));
    return num * 100000;
  } else if (cleaned.includes('k')) {
    const num = parseFloat(cleaned.replace(/[^0-9.]/g, ''));
    return num * 1000;
  } else {
    return parseFloat(cleaned) || 0;
  }
};

const formatPriceDisplay = (value) => {
  if (!value) return '₹0';
  
  const num = parseFloat(value);
  
  if (num >= 10000000) {
    const crores = num / 10000000;
    return `₹${crores % 1 === 0 ? crores : crores.toFixed(2)} Cr`;
  } else if (num >= 100000) {
    const lakhs = num / 100000;
    return `₹${lakhs % 1 === 0 ? lakhs : lakhs.toFixed(2)} Lakh`;
  } else if (num >= 1000) {
    return `₹${num.toLocaleString('en-IN')}`;
  } else {
    return `₹${num}`;
  }
};

// Smart search parser (same as before)
const parseSmartSearch = (query) => {
  if (!query) return null;
  
  const q = query.toLowerCase().trim();
  const filters = {};
  
  const typeMap = {
    'villa': 'Villa', 'villas': 'Villa',
    'house': 'Standalone House', 'houses': 'Standalone House',
    'flat': 'Flat', 'flats': 'Flat',
    'apartment': 'Apartment', 'apartments': 'Apartment',
    'penthouse': 'Penthouse', 'studio': 'Studio',
    'office': 'Office Space', 'shop': 'Shop', 'shops': 'Shop',
    'warehouse': 'Warehouse', 'restaurant': 'Restaurant',
    'plot': 'Residential Plot', 'plots': 'Residential Plot',
    'land': 'Residential Plot'
  };
  
  for (const [key, value] of Object.entries(typeMap)) {
    if (q.includes(key)) {
      filters.subType = value;
      break;
    }
  }
  
  const bhkMatch = q.match(/(\d+)\s*bhk/i);
  if (bhkMatch) filters.bhk = `${bhkMatch[1]} BHK`;
  else if (q.includes('studio')) filters.bhk = 'Studio';
  
  const locationMatch = q.match(/(?:in|near|at)\s+([a-z\s]+?)(?:\s+(?:with|under|above|below|for)|$)/i);
  if (locationMatch) filters.location = locationMatch[1].trim();
  
  const priceUnderMatch = q.match(/(?:under|below|less than|upto)\s+([\d.]+\s*(?:cr|crore|lakh|lac|k)?)/i);
  if (priceUnderMatch) filters.maxPrice = parsePriceToValue(priceUnderMatch[1]);
  
  const priceAboveMatch = q.match(/(?:above|over|more than|from)\s+([\d.]+\s*(?:cr|crore|lakh|lac|k)?)/i);
  if (priceAboveMatch) filters.minPrice = parsePriceToValue(priceAboveMatch[1]);
  
  return Object.keys(filters).length > 0 ? filters : null;
};

const applySmartFilters = (properties, searchQuery) => {
  const smartFilters = parseSmartSearch(searchQuery);
  
  if (!smartFilters) {
    const term = searchQuery.toLowerCase();
    return properties.filter(prop => 
      prop.name.toLowerCase().includes(term) ||
      prop.location.toLowerCase().includes(term) ||
      prop.description.toLowerCase().includes(term)
    );
  }
  
  let filtered = [...properties];
  
  if (smartFilters.subType) {
    filtered = filtered.filter(prop => prop.sub_type === smartFilters.subType);
  }
  if (smartFilters.bhk) {
    filtered = filtered.filter(prop => prop.bhk_type === smartFilters.bhk);
  }
  if (smartFilters.location) {
    const loc = smartFilters.location.toLowerCase();
    filtered = filtered.filter(prop => prop.location.toLowerCase().includes(loc));
  }
  if (smartFilters.minPrice) {
    filtered = filtered.filter(prop => prop.price_value >= smartFilters.minPrice);
  }
  if (smartFilters.maxPrice) {
    filtered = filtered.filter(prop => prop.price_value <= smartFilters.maxPrice);
  }
  
  return filtered;
};

const PropertyManager = () => {
  const [properties, setProperties] = useState([]);
  const [filteredProperties, setFilteredProperties] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [currentView, setCurrentView] = useState('properties');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  
  // Loading states
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ type: '', current: 0, total: 0 });
  const [error, setError] = useState(null);
  
  // WhatsApp share options state
  const [showShareModal, setShowShareModal] = useState(false);
  const [propertyToShare, setPropertyToShare] = useState(null);
  const [shareOptions, setShareOptions] = useState({
    name: true, location: true, type: true, bhk: true, bathrooms: true,
    area: true, dimensions: true, price: true, status: true, description: true,
    amenities: true, images: true, videos: true, pdfs: true, agents: true, owner: true
  });

  const [formData, setFormData] = useState({
    name: '', type: 'residential', subType: '', bhkType: '', bathrooms: '',
    location: '', mapsLink: '', area: '', areaUnit: '', areaValue: '', areaDisplay: '',
    dimensions: { length: '', width: '', height: '', unit: 'feet' },
    priceValue: 0, priceDisplay: '', description: '',
    primaryAgent: { name: '', phone: '', whatsapp: '' },
    subAgents: [],
    owner: { name: '', phone: '', whatsapp: '' },
    email: '', images: [], videos: [], pdfs: [],
    featured: false, status: 'available', amenities: []
  });

  // Load properties on mount
  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchProperties();
      setProperties(data);
      setFilteredProperties(data);
    } catch (err) {
      console.error('Error loading properties:', err);
      setError('Failed to load properties. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let filtered = [...properties];

    if (searchTerm) {
      filtered = applySmartFilters(filtered, searchTerm);
    }

    if (filterType !== 'all') {
      filtered = filtered.filter(prop => prop.type === filterType);
    }

    if (minPrice) {
      const minVal = parsePriceToValue(minPrice);
      filtered = filtered.filter(prop => prop.price_value >= minVal);
    }

    if (maxPrice) {
      const maxVal = parsePriceToValue(maxPrice);
      filtered = filtered.filter(prop => prop.price_value <= maxVal);
    }

    setFilteredProperties(filtered);
  }, [searchTerm, filterType, minPrice, maxPrice, properties]);

  const resetForm = () => {
    setFormData({
      name: '', type: 'residential', subType: '', bhkType: '', bathrooms: '',
      location: '', area: '', areaUnit: '', areaValue: '', areaDisplay: '',
      dimensions: { length: '', width: '', height: '', unit: 'feet' },
      priceValue: 0, priceDisplay: '', description: '',
      primaryAgent: { name: '', phone: '', whatsapp: '' },
      subAgents: [],
      owner: { name: '', phone: '', whatsapp: '' },
      email: '', images: [], videos: [], pdfs: [],
      featured: false, status: 'available', amenities: []
    });
    setEditingProperty(null);
  };

  const handlePriceChange = (value) => {
    const priceValue = parsePriceToValue(value);
    const priceDisplay = formatPriceDisplay(priceValue);
    
    setFormData(prev => ({
      ...prev,
      price: value,
      priceValue: priceValue,
      priceDisplay: priceDisplay
    }));
  };

  const handleAreaChange = (sqFt, unit, unitValue) => {
    let displayText = '';
    
    if (sqFt && unit && unitValue) {
      displayText = `${unitValue} ${unit} (${sqFt} sq ft)`;
    } else if (sqFt && !unit) {
      displayText = `${sqFt} sq ft`;
    } else if (unit && unitValue) {
      displayText = `${unitValue} ${unit}`;
    }
    
    setFormData(prev => ({
      ...prev,
      area: sqFt || '',
      areaUnit: unit || '',
      areaValue: unitValue || '',
      areaDisplay: displayText
    }));
  };

  const handlePrimaryAgentChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      primaryAgent: { ...prev.primaryAgent, [field]: value }
    }));
  };

  const handleOwnerChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      owner: { ...prev.owner, [field]: value }
    }));
  };

  const addSubAgent = () => {
    setFormData(prev => ({
      ...prev,
      subAgents: [...prev.subAgents, { name: '', phone: '', whatsapp: '' }]
    }));
  };

  const removeSubAgent = (index) => {
    setFormData(prev => ({
      ...prev,
      subAgents: prev.subAgents.filter((_, i) => i !== index)
    }));
  };

  const handleSubAgentChange = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      subAgents: prev.subAgents.map((agent, i) => 
        i === index ? { ...agent, [field]: value } : agent
      )
    }));
  };

  const handleDimensionChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      dimensions: { ...prev.dimensions, [field]: value }
    }));
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    
    // Convert to base64 for preview (backend will handle compression)
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          images: [...prev.images, reader.result]
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const handleVideoUpload = (e) => {
    const files = Array.from(e.target.files);
    setFormData(prev => ({
      ...prev,
      videos: [...prev.videos, ...files]
    }));
  };

  const handlePDFUpload = (e) => {
    const files = Array.from(e.target.files);
    setFormData(prev => ({
      ...prev,
      pdfs: [...prev.pdfs, ...files]
    }));
  };

  const removeImage = (index) => {
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  };

  const removeVideo = (index) => {
    setFormData(prev => ({
      ...prev,
      videos: prev.videos.filter((_, i) => i !== index)
    }));
  };

  const removePDF = (index) => {
    setFormData(prev => ({
      ...prev,
      pdfs: prev.pdfs.filter((_, i) => i !== index)
    }));
  };

  const toggleAmenity = (amenity) => {
    setFormData(prev => ({
      ...prev,
      amenities: prev.amenities.includes(amenity)
        ? prev.amenities.filter(a => a !== amenity)
        : [...prev.amenities, amenity]
    }));
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.subType || !formData.location || 
        !formData.area || !formData.price || !formData.description) {
      alert('Please fill in all required fields');
      return;
    }
    
    try {
      setUploading(true);
      setError(null);
      
      // Separate existing files from new files
      const existingImages = formData.images.filter(img => 
        typeof img === 'object' && img.url // Existing files have {url, fileName, size}
      );
      const newImages = formData.images.filter(img => 
        typeof img === 'string' && img.startsWith('data:') // New files are base64 strings
      );
      
      const existingVideos = formData.videos.filter(vid => 
        typeof vid === 'object' && vid.url
      );
      const newVideos = formData.videos.filter(vid => 
        vid instanceof File // New videos are File objects
      );
      
      const existingPDFs = formData.pdfs.filter(pdf => 
        typeof pdf === 'object' && pdf.url
      );
      const newPDFs = formData.pdfs.filter(pdf => 
        pdf instanceof File // New PDFs are File objects
      );
      
      console.log('Existing files:', { 
        images: existingImages.length, 
        videos: existingVideos.length, 
        pdfs: existingPDFs.length 
      });
      console.log('New files:', { 
        images: newImages.length, 
        videos: newVideos.length, 
        pdfs: newPDFs.length 
      });
      
      // Step 1: Create/Update property with existing files
      const propertyData = {
        name: formData.name,
        type: formData.type,
        subType: formData.subType,
        bhkType: formData.bhkType,
        bathrooms: formData.bathrooms,
        location: formData.location,
        area: formData.area,
        areaUnit: formData.areaUnit,
        areaValue: formData.areaValue,
        areaDisplay: formData.areaDisplay,
        dimensions: formData.dimensions,
        price: formData.price,
        priceValue: formData.priceValue,
        priceDisplay: formData.priceDisplay,
        description: formData.description,
        primaryAgent: formData.primaryAgent,
        subAgents: formData.subAgents,
        owner: formData.owner,
        email: formData.email,
        featured: formData.featured,
        status: formData.status,
        amenities: formData.amenities,
        images: existingImages,
        videos: existingVideos,
        pdfs: existingPDFs
      };

      let savedProperty;
      if (editingProperty) {
        savedProperty = await updateProperty(editingProperty.id, propertyData);
      } else {
        savedProperty = await createProperty(propertyData);
      }

      // Step 2: Upload new files if any
      const hasNewFiles = newImages.length > 0 || newVideos.length > 0 || newPDFs.length > 0;
      
      if (hasNewFiles) {
        console.log('Uploading new files...');
        
        const uploadedFiles = await uploadAllFiles(
          {
            images: newImages,
            videos: newVideos,
            pdfs: newPDFs
          },
          savedProperty.id,
          (progress) => setUploadProgress(progress)
        );
        
        // Step 3: Merge existing files with newly uploaded files
        const updatedPropertyData = {
          ...propertyData,
          images: [...existingImages, ...uploadedFiles.images],
          videos: [...existingVideos, ...uploadedFiles.videos],
          pdfs: [...existingPDFs, ...uploadedFiles.pdfs]
        };
        
        savedProperty = await updateProperty(savedProperty.id, updatedPropertyData);
        console.log('Property updated with new files');
      } else {
        console.log('No new files to upload, property saved with existing files');
      }

      // Reload properties
      await loadProperties();
      
      setShowAddModal(false);
      resetForm();
      alert('Property saved successfully!');
    } catch (err) {
      console.error('Error saving property:', err);
      setError('Failed to save property. Please try again.');
      alert(`Failed to save property: ${err.message}`);
    } finally {
      setUploading(false);
      setUploadProgress({ type: '', current: 0, total: 0 });
    }
  };

  const handleEdit = (property) => {
    setEditingProperty(property);

    // Load existing files as objects (not base64)
    const existingImages = property.images || [];
    const existingVideos = property.videos || [];
    const existingPDFs = property.pdfs || [];

    setFormData({
      ...property,
      dimensions: property.dimensions || { length: '', width: '', height: '', unit: 'feet' },
      primaryAgent: property.primary_agent || { name: '', phone: '', whatsapp: '' },
      subAgents: property.sub_agents || [],
      owner: property.owner || { name: '', phone: '', whatsapp: '' },
      images: existingImages,
      videos: existingVideos,
      pdfs: existingPDFs,
      amenities: property.amenities || [],
      name: property.name || '',
      type: property.type || 'residential',
      subType: property.sub_type || '',
      bhkType: property.bhk_type || '',
      bathrooms: property.bathrooms || '',
      location: property.location || '',
      mapsLink: property.maps_link || '',
      area: property.area || '',
      areaUnit: property.area_unit || '',
      areaValue: property.area_value || '',
      areaDisplay: property.area_display || '',
      price: property.price || '',
      priceValue: property.price_value || 0,
      priceDisplay: property.price_display || '',
      description: property.description || '',
      email: property.email || '',
      featured: property.featured || false,
      status: property.status || 'available'
    });

    setShowAddModal(true);
    setCurrentView('properties');
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this property?')) return;
    
    try {
      setLoading(true);
      await deleteProperty(id);
      await loadProperties();
      handleBackToProperties();
      alert('Property deleted successfully!');
    } catch (err) {
      console.error('Error deleting property:', err);
      alert('Failed to delete property. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const openShareModal = (property) => {
    setPropertyToShare(property);
    setShowShareModal(true);
  };

  const toggleShareOption = (option) => {
    setShareOptions(prev => ({ ...prev, [option]: !prev[option] }));
  };

  const shareToWhatsApp = async () => {
    if (!propertyToShare) return;
    
    const property = propertyToShare;
    let message = '';
    
    if (shareOptions.name) message += `🏠 *${property.name}*\n\n`;
    if (shareOptions.location) message += `📍 *Location:* ${property.location}\n`;
    if (shareOptions.type) message += `🗝️ *Type:* ${property.type.charAt(0).toUpperCase() + property.type.slice(1)} - ${property.sub_type}`;
    if (shareOptions.bhk && property.bhk_type) message += `\n🏠 *Configuration:* ${property.bhk_type}`;
    if (shareOptions.bathrooms && property.bathrooms) message += `\n🚿 *Bathrooms:* ${property.bathrooms}`;
    
    message += '\n';
    
    if (shareOptions.area) {
      const areaInfo = property.area_display || `${property.area} sq ft`;
      message += `📏 *Area:* ${areaInfo}\n`;
    }
    
    if (shareOptions.dimensions && property.dimensions && (property.dimensions.length || property.dimensions.width || property.dimensions.height)) {
      const dims = [];
      if (property.dimensions.length) dims.push(`L: ${property.dimensions.length}`);
      if (property.dimensions.width) dims.push(`W: ${property.dimensions.width}`);
      if (property.dimensions.height) dims.push(`H: ${property.dimensions.height}`);
      if (dims.length > 0) message += `📐 *Dimensions:* ${dims.join(' × ')} ${property.dimensions.unit}\n`;
    }
    
    if (shareOptions.price) message += `💰 *Price:* ${property.price_display}\n`;
    if (shareOptions.status) message += `📊 *Status:* ${property.status.charAt(0).toUpperCase() + property.status.slice(1)}\n`;
    if (shareOptions.description) message += `\n📝 *Description:*\n${property.description}`;
    if (shareOptions.amenities && property.amenities?.length > 0) message += `\n\n✨ *Amenities:* ${property.amenities.join(', ')}`;
    if (shareOptions.images && property.images?.length > 0) message += `\n\n📸 *Images:* ${property.images.length} photo(s) available`;
    if (shareOptions.videos && property.videos?.length > 0) message += `\n🎥 *Videos:* ${property.videos.length} video(s) available`;
    if (shareOptions.pdfs && property.pdfs?.length > 0) message += `\n📄 *Documents:* ${property.pdfs.length} PDF(s) available`;
    
    if (shareOptions.agents || shareOptions.owner) {
      message += '\n\n';
      
      if (shareOptions.agents && property.primary_agent && (property.primary_agent.name || property.primary_agent.phone || property.primary_agent.whatsapp)) {
        message += '👤 *Primary Agent:*\n';
        if (property.primary_agent.name) message += `Name: ${property.primary_agent.name}\n`;
        if (property.primary_agent.phone) message += `📞 Phone: ${property.primary_agent.phone}\n`;
        if (property.primary_agent.whatsapp) message += `💬 WhatsApp: ${property.primary_agent.whatsapp}\n`;
      }
      
      if (shareOptions.agents && property.sub_agents && property.sub_agents.length > 0) {
        property.sub_agents.forEach((agent, index) => {
          if (agent.name || agent.phone || agent.whatsapp) {
            message += `\n👥 *Sub Agent ${index + 1}:*\n`;
            if (agent.name) message += `Name: ${agent.name}\n`;
            if (agent.phone) message += `📞 Phone: ${agent.phone}\n`;
            if (agent.whatsapp) message += `💬 WhatsApp: ${agent.whatsapp}\n`;
          }
        });
      }
      
      if (shareOptions.owner && property.owner && (property.owner.name || property.owner.phone || property.owner.whatsapp)) {
        message += '\n🏛️ *Owner:*\n';
        if (property.owner.name) message += `Name: ${property.owner.name}\n`;
        if (property.owner.phone) message += `📞 Phone: ${property.owner.phone}\n`;
        if (property.owner.whatsapp) message += `💬 WhatsApp: ${property.owner.whatsapp}`;
      }
    }

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/?text=${encodedMessage}`;
    
    window.open(whatsappUrl, '_blank');
    setShowShareModal(false);
  };

  const showBHKField = () => {
    return formData.type === 'residential' && 
           ['Flat', 'Apartment', 'Penthouse'].includes(formData.subType);
  };

  const viewPropertyDetails = (property) => {
    setSelectedProperty(property);
    setCurrentView('details');
  };

  const handleBackToProperties = () => {
    setSelectedProperty(null);
    setCurrentView('properties');
  };

  const featuredProperties = filteredProperties.filter(p => p.featured);

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    else return (bytes / 1048576).toFixed(1) + ' MB';
  };

  if (loading && properties.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-emerald-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading properties...</p>
        </div>
      </div>
    );
  }

  if (error && properties.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <p className="text-gray-800 font-semibold mb-2">Connection Error</p>
          <p className="text-gray-600 mb-4">{error}</p>
          <button 
            onClick={loadProperties}
            className="bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile Menu Button */}
      <button
        onClick={() => setSidebarOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-40 p-2 bg-white rounded-lg shadow-lg border border-gray-200"
      >
        <Menu className="w-6 h-6 text-gray-700" />
      </button>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-white border-r border-gray-200 flex flex-col
        transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Close button for mobile */}
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-lg"
        >
          <X className="w-5 h-5 text-gray-600" />
        </button>

        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center">
              <Home className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-800">PremiumHomes</h1>
              <p className="text-sm text-gray-500">Real Estate Broker</p>
            </div>
          </div>
        </div>

        <div className="flex-1 p-4 overflow-y-auto">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 px-3">Management</p>
          <nav className="space-y-1">
            <button
              onClick={() => {
                setCurrentView('properties');
                setSidebarOpen(false); // Close on mobile after click
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                currentView === 'properties' ? 'bg-emerald-50 text-emerald-600' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Building2 className="w-5 h-5" />
              <span className="font-medium">Properties</span>
            </button>
            <button
              onClick={() => {
                resetForm();
                setShowAddModal(true);
                setSidebarOpen(false); // Close on mobile after click
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors"
            >
              <Plus className="w-5 h-5" />
              <span className="font-medium">Add Property</span>
            </button>
            <button
              onClick={() => {
                setCurrentView('dashboard');
                setSidebarOpen(false); // Close on mobile after click
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                currentView === 'dashboard' ? 'bg-emerald-50 text-emerald-600' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <LayoutGrid className="w-5 h-5" />
              <span className="font-medium">Dashboard</span>
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-gray-200 space-y-3">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Phone className="w-4 h-4" />
            <span>(555) 123-4567</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span className="text-lg">✉</span>
            <span>info@premiumhomes.com</span>
          </div>
          
          {/* Logout Button */}
          <button
            onClick={() => {
              if (window.confirm('Are you sure you want to logout?')) {
                logout();
              }
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors mt-3"
          >
            <LogOut className="w-4 h-4" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto pt-16 lg:pt-0">
        {currentView === 'properties' && (
          <div className="p-4 lg:p-8">
            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Filter className="w-5 h-5 text-gray-400" />
                  <span className="font-medium text-gray-700">Filters:</span>
                </div>
                
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                >
                  <option value="all">All Types</option>
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="plot">Plot/Land</option>
                </select>

                <input
                  type="text"
                  placeholder="Min Price (e.g., 10 Lakh)"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-40 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />

                <input
                  type="text"
                  placeholder="Max Price (e.g., 2 Cr)"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-40 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                />

                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder='Try "3 BHK flat near Bandra" or "villa under 2 cr"...'
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Featured Properties */}
            {featuredProperties.length > 0 && (
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-1 bg-emerald-500 rounded-full"></div>
                  <h2 className="text-2xl font-bold text-gray-800">Featured Properties</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featuredProperties.map(property => (
                    <PropertyCard key={property.id} property={property} onView={viewPropertyDetails} featured />
                  ))}
                </div>
              </div>
            )}

            {/* All Properties */}
            <div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">All Properties</h2>
              {filteredProperties.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-lg">
                  <Home className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg">No properties found</p>
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="mt-4 text-emerald-600 hover:text-emerald-700"
                    >
                      Clear search
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProperties.map(property => (
                    <PropertyCard key={property.id} property={property} onView={viewPropertyDetails} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {currentView === 'details' && (
          <PropertyDetails 
            property={selectedProperty} 
            onBack={handleBackToProperties}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onShare={openShareModal}
            uploading={uploading}
            formatFileSize={formatFileSize}
          />
        )}

        {currentView === 'dashboard' && (
          <div className="p-8">
            <h2 className="text-3xl font-bold text-gray-800 mb-6">Dashboard</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-gray-500 text-sm font-medium">Total Properties</p>
                <p className="text-3xl font-bold text-gray-800 mt-2">{properties.length}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-gray-500 text-sm font-medium">Featured</p>
                <p className="text-3xl font-bold text-emerald-600 mt-2">{properties.filter(p => p.featured).length}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow-sm">
                <p className="text-gray-500 text-sm font-medium">Available</p>
                <p className="text-3xl font-bold text-blue-600 mt-2">{properties.filter(p => p.status === 'available').length}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-3xl w-full my-8">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between rounded-t-lg z-10">
              <h2 className="text-2xl font-bold text-gray-800">
                {editingProperty ? 'Edit Property' : 'Add New Property'}
              </h2>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Property Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="e.g., Luxury Villa in Bandra"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Property Type *</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData(prev => ({ ...prev, type: e.target.value, subType: '', bhkType: '' }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                    <option value="plot">Plot/Land</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sub Type *</label>
                  <select
                    value={formData.subType}
                    onChange={(e) => setFormData(prev => ({ ...prev, subType: e.target.value, bhkType: '' }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    <option value="">Select...</option>
                    {PROPERTY_TYPES[formData.type].map(subType => (
                      <option key={subType} value={subType}>{subType}</option>
                    ))}
                  </select>
                </div>

                {showBHKField() && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">BHK Configuration</label>
                      <select
                        value={formData.bhkType}
                        onChange={(e) => setFormData(prev => ({ ...prev, bhkType: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      >
                        <option value="">Select BHK...</option>
                        {BHK_OPTIONS.map(bhk => (
                          <option key={bhk} value={bhk}>{bhk}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Bathrooms</label>
                      <input
                        type="number"
                        value={formData.bathrooms}
                        onChange={(e) => setFormData(prev => ({ ...prev, bathrooms: e.target.value }))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="e.g., 2"
                      />
                    </div>
                  </>
                )}

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Location *</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData(prev => ({ ...prev, location: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="e.g., Bandra West, Mumbai"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Area / Plot Size</label>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <input
                        type="text"
                        value={formData.area}
                        onChange={(e) => handleAreaChange(e.target.value, formData.areaUnit, formData.areaValue)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Sq Ft (optional)"
                      />
                    </div>
                    <div>
                      <select
                        value={formData.areaUnit}
                        onChange={(e) => handleAreaChange(formData.area, e.target.value, formData.areaValue)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      >
                        <option value="">Select Unit</option>
                        {Object.keys(INDIAN_UNITS).map(unit => (
                          <option key={unit} value={unit}>{unit}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <input
                        type="text"
                        value={formData.areaValue}
                        onChange={(e) => handleAreaChange(formData.area, formData.areaUnit, e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Value"
                        disabled={!formData.areaUnit}
                      />
                    </div>
                  </div>
                  {formData.areaDisplay && (
                    <p className="text-xs text-emerald-600 mt-1">
                      Will display as: {formData.areaDisplay}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    Fill sq ft only, or other unit only, or both
                  </p>
                </div>

                {/* NEW: Property Dimensions Section */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                    <Ruler className="w-4 h-4" />
                    Property Dimensions (Optional)
                  </label>
                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <input
                        type="text"
                        value={formData.dimensions.length}
                        onChange={(e) => handleDimensionChange('length', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Length"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={formData.dimensions.width}
                        onChange={(e) => handleDimensionChange('width', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Width"
                      />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={formData.dimensions.height}
                        onChange={(e) => handleDimensionChange('height', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Height"
                      />
                    </div>
                    <div>
                      <select
                        value={formData.dimensions.unit}
                        onChange={(e) => handleDimensionChange('unit', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      >
                        <option value="feet">Feet</option>
                        <option value="meters">Meters</option>
                        <option value="yards">Yards</option>
                      </select>
                    </div>
                  </div>
                  {(formData.dimensions.length || formData.dimensions.width || formData.dimensions.height) && (
                    <p className="text-xs text-emerald-600 mt-1">
                      Will display as: {[
                        formData.dimensions.length && `L: ${formData.dimensions.length}`,
                        formData.dimensions.width && `W: ${formData.dimensions.width}`,
                        formData.dimensions.height && `H: ${formData.dimensions.height}`
                      ].filter(Boolean).join(' × ')} {formData.dimensions.unit}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Price *</label>
                  <input
                    type="text"
                    value={formData.price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="e.g., 1 Cr, 50 Lakh, 5000000"
                  />
                  {formData.priceValue > 0 && (
                    <p className="text-xs text-emerald-600 mt-1">
                      Will display as: {formData.priceDisplay}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email (Optional)</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="e.g., agent@example.com"
                  />
                </div>

                {/* NEW: Primary Agent Section */}
                <div className="col-span-2">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <Phone className="w-5 h-5" />
                    Primary Agent Details
                  </h3>
                  <div className="grid grid-cols-3 gap-3 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <input
                        type="text"
                        value={formData.primaryAgent.name}
                        onChange={(e) => handlePrimaryAgentChange('name', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Agent Name"
                      />
                    </div>
                    <div>
                      <input
                        type="tel"
                        value={formData.primaryAgent.phone}
                        onChange={(e) => handlePrimaryAgentChange('phone', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Phone Number"
                      />
                    </div>
                    <div>
                      <input
                        type="tel"
                        value={formData.primaryAgent.whatsapp}
                        onChange={(e) => handlePrimaryAgentChange('whatsapp', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="WhatsApp Number"
                      />
                    </div>
                  </div>
                </div>

                {/* NEW: Sub Agents Section */}
                <div className="col-span-2">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Phone className="w-5 h-5" />
                      Sub Agents (Optional)
                    </h3>
                    <button
                      type="button"
                      onClick={addSubAgent}
                      className="text-sm bg-blue-500 text-white px-3 py-1 rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Add Sub Agent
                    </button>
                  </div>
                  {formData.subAgents.map((agent, index) => (
                    <div key={index} className="grid grid-cols-3 gap-3 p-4 bg-gray-50 rounded-lg mb-2 relative">
                      <button
                        type="button"
                        onClick={() => removeSubAgent(index)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      <div>
                        <input
                          type="text"
                          value={agent.name}
                          onChange={(e) => handleSubAgentChange(index, 'name', e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                          placeholder="Agent Name"
                        />
                      </div>
                      <div>
                        <input
                          type="tel"
                          value={agent.phone}
                          onChange={(e) => handleSubAgentChange(index, 'phone', e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                          placeholder="Phone Number"
                        />
                      </div>
                      <div>
                        <input
                          type="tel"
                          value={agent.whatsapp}
                          onChange={(e) => handleSubAgentChange(index, 'whatsapp', e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                          placeholder="WhatsApp Number"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* NEW: Owner Section */}
                <div className="col-span-2">
                  <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <Home className="w-5 h-5" />
                    Owner Details (Optional)
                  </h3>
                  <div className="grid grid-cols-3 gap-3 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <input
                        type="text"
                        value={formData.owner.name}
                        onChange={(e) => handleOwnerChange('name', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Owner Name"
                      />
                    </div>
                    <div>
                      <input
                        type="tel"
                        value={formData.owner.phone}
                        onChange={(e) => handleOwnerChange('phone', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="Phone Number"
                      />
                    </div>
                    <div>
                      <input
                        type="tel"
                        value={formData.owner.whatsapp}
                        onChange={(e) => handleOwnerChange('whatsapp', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                        placeholder="WhatsApp Number"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  >
                    <option value="available">Available</option>
                    <option value="sold">Sold</option>
                    <option value="rented">Rented</option>
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.featured}
                      onChange={(e) => setFormData(prev => ({ ...prev, featured: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Mark as Featured</span>
                  </label>
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    rows="3"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                    placeholder="Describe the property features, amenities, etc."
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Amenities</label>
                  <div className="flex flex-wrap gap-2">
                    {AMENITIES.map(amenity => (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() => toggleAmenity(amenity)}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                          formData.amenities.includes(amenity)
                            ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-500'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {amenity}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Property Images */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Property Images</label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                  {formData.images.length > 0 && (
                    <div className="grid grid-cols-5 gap-2 mt-3">
                      {formData.images.map((img, index) => {
                        // Check if it's an existing file (object with url) or new file (base64 string)
                        const imageUrl = typeof img === 'object' && img.url 
                          ? img.url 
                          : img; // base64 string
                        
                        return (
                          <div key={index} className="relative">
                            <img 
                              src={imageUrl} 
                              alt={`Property ${index + 1}`} 
                              className="w-full h-20 object-cover rounded" 
                            />
                            <button
                              type="button"
                              onClick={() => removeImage(index)}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                            {typeof img === 'object' && img.url && (
                              <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-50 text-white text-xs px-1 py-0.5 text-center">
                                Existing
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Property Videos */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                    <Video className="w-4 h-4" />
                    Property Videos
                  </label>
                  <input
                    type="file"
                    accept="video/*"
                    multiple
                    onChange={handleVideoUpload}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Supported formats: MP4, MOV, AVI, etc.</p>
                  {formData.videos.length > 0 && (
                    <div className="space-y-2 mt-3">
                      {formData.videos.map((video, index) => {
                        const isExisting = typeof video === 'object' && video.url;
                        const videoName = isExisting ? video.fileName : video.name;
                        const videoSize = isExisting ? video.size : video.size;
                        
                        return (
                          <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center gap-3">
                              <Video className="w-5 h-5 text-blue-600" />
                              <div>
                                <p className="text-sm font-medium text-gray-700">{videoName}</p>
                                <p className="text-xs text-gray-500">
                                  {formatFileSize(videoSize)}
                                  {isExisting && <span className="ml-2 text-emerald-600">• Existing</span>}
                                  {!isExisting && <span className="ml-2 text-blue-600">• New</span>}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeVideo(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Property PDFs */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Property Documents (PDFs)
                  </label>
                  <input
                    type="file"
                    accept=".pdf"
                    multiple
                    onChange={handlePDFUpload}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Floor plans, brochures, legal documents, etc.</p>
                  {formData.pdfs.length > 0 && (
                    <div className="space-y-2 mt-3">
                      {formData.pdfs.map((pdf, index) => {
                        const isExisting = typeof pdf === 'object' && pdf.url;
                        const pdfName = isExisting ? pdf.fileName : pdf.name;
                        const pdfSize = isExisting ? pdf.size : pdf.size;
                        
                        return (
                          <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center gap-3">
                              <FileText className="w-5 h-5 text-red-600" />
                              <div>
                                <p className="text-sm font-medium text-gray-700">{pdfName}</p>
                                <p className="text-xs text-gray-500">
                                  {formatFileSize(pdfSize)}
                                  {isExisting && <span className="ml-2 text-emerald-600">• Existing</span>}
                                  {!isExisting && <span className="ml-2 text-blue-600">• New</span>}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => removePDF(index)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <X className="w-5 h-5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="flex-1 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors"
                >
                  {editingProperty ? 'Update Property' : 'Add Property'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* NEW: Share Options Modal */}
      {showShareModal && propertyToShare && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between rounded-t-lg z-10">
              <h2 className="text-2xl font-bold text-gray-800">Select Info to Share</h2>
              <button
                onClick={() => setShowShareModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">Choose what information to include in the WhatsApp message:</p>
              
              <div className="grid grid-cols-2 gap-3 mb-6">
                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.name}
                    onChange={() => toggleShareOption('name')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Property Name</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.location}
                    onChange={() => toggleShareOption('location')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Location</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.type}
                    onChange={() => toggleShareOption('type')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Property Type</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.bhk}
                    onChange={() => toggleShareOption('bhk')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">BHK Configuration</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.bathrooms}
                    onChange={() => toggleShareOption('bathrooms')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Bathrooms</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.area}
                    onChange={() => toggleShareOption('area')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Area</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.dimensions}
                    onChange={() => toggleShareOption('dimensions')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Dimensions</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.price}
                    onChange={() => toggleShareOption('price')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Price</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.status}
                    onChange={() => toggleShareOption('status')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Status</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.description}
                    onChange={() => toggleShareOption('description')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Description</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.amenities}
                    onChange={() => toggleShareOption('amenities')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Amenities</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.images}
                    onChange={() => toggleShareOption('images')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Images Count</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.videos}
                    onChange={() => toggleShareOption('videos')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Videos Count</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.pdfs}
                    onChange={() => toggleShareOption('pdfs')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Documents Count</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.agents}
                    onChange={() => toggleShareOption('agents')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Agent Details</span>
                </label>

                <label className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareOptions.owner}
                    onChange={() => toggleShareOption('owner')}
                    className="w-5 h-5 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-gray-700">Owner Details</span>
                </label>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowShareModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={shareToWhatsApp}
                  disabled={uploading}
                  className="flex-1 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:bg-gray-400 flex items-center justify-center gap-2"
                >
                  {uploading ? (
                    'Sharing...'
                  ) : (
                    <>
                      <Share2 className="w-5 h-5" />
                      Share Now
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
          </div>
  );
};

// PropertyCard Component
const PropertyCard = ({ property, onView, featured = false }) => {
  return (
    <div className="bg-white rounded-lg overflow-hidden shadow-sm hover:shadow-lg transition-shadow cursor-pointer border border-gray-200" onClick={() => onView(property)}>
      <div className="relative h-56">
        {property.images && property.images.length > 0 ? (
          <img src={property.images[0].url || property.images[0]} alt={property.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center">
            <Home className="w-16 h-16 text-gray-400" />
          </div>
        )}
        {featured && (
          <div className="absolute top-3 left-3 bg-emerald-500 text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
            <Star className="w-3 h-3 fill-current" />
            Featured
          </div>
        )}
        <div className="absolute top-3 right-3 bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
          For Sale
        </div>
        {property.images && property.images.length > 1 && (
          <div className="absolute bottom-3 right-3 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs">
            +{property.images.length - 1} more
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex gap-2">
          {property.videos?.length > 0 && (
            <div className="bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
              <Video className="w-3 h-3" />
              {property.videos.length}
            </div>
          )}
          {property.pdfs?.length > 0 && (
            <div className="bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
              <FileText className="w-3 h-3" />
              {property.pdfs.length}
            </div>
          )}
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 className="text-xl font-bold text-gray-800 mb-1">{property.name}</h3>
            <div className="flex items-center gap-1 text-gray-500 text-sm">
              <MapPin className="w-4 h-4" />
              <span>{property.location}</span>
            </div>
          </div>
          <button className="text-gray-400 hover:text-red-500 transition-colors">
            <Heart className="w-5 h-5" />
          </button>
        </div>

        <div className="text-2xl font-bold text-emerald-600 mb-3">
          {property.price_display || property.priceDisplay}
        </div>

        <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
          {property.bhk_type && (
            <div className="flex items-center gap-1">
              <Bed className="w-4 h-4" />
              <span>{property.bhk_type}</span>
            </div>
          )}
          {property.bathrooms && (
            <div className="flex items-center gap-1">
              <Bath className="w-4 h-4" />
              <span>{property.bathrooms}</span>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Maximize2 className="w-4 h-4" />
            <span>{property.area_display || property.areaDisplay || `${property.area} sq ft`}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100">
          <span className="inline-block px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
            {property.sub_type || property.subType}
          </span>
        </div>

        <button className="w-full mt-4 bg-gray-900 text-white py-2 rounded-lg font-medium hover:bg-gray-800 transition-colors">
          View Details
        </button>
      </div>
    </div>
  );
};

// PropertyDetails Component
const PropertyDetails = ({ property, onBack, onEdit, onDelete, onShare, uploading, formatFileSize }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <button 
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
            <span className="font-medium">Back to Properties</span>
          </button>
          <div className="flex gap-3">
            <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <Heart className="w-5 h-5 text-gray-600" />
            </button>
            <button 
              onClick={() => onShare(property)}
              disabled={uploading}
              className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:bg-gray-400"
            >
              <Share2 className="w-5 h-5" />
              Share on WhatsApp
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            {property.images && property.images.length > 0 && (
              <div className="bg-white rounded-lg overflow-hidden">
                <div className="relative h-96 bg-gray-200">
                  <img 
                    src={property.images[currentImageIndex].url || property.images[currentImageIndex]} 
                    alt={property.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {property.images.length > 1 && (
                  <div className="p-4 flex gap-2 overflow-x-auto">
                    {property.images.map((img, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentImageIndex(index)}
                        className={`flex-shrink-0 w-20 h-20 rounded overflow-hidden border-2 transition-all ${
                          currentImageIndex === index ? 'border-emerald-500' : 'border-transparent'
                        }`}
                      >
                        <img src={img.url || img} alt={`Thumbnail ${index + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Property Info */}
            <div className="bg-white rounded-lg p-6">
              <div className="flex items-center gap-3 mb-4">
                {property.featured && (
                  <span className="bg-emerald-500 text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
                    <Star className="w-3 h-3 fill-current" />
                    Featured
                  </span>
                )}
                <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
                  For Sale
                </span>
              </div>

              <h1 className="text-3xl font-bold text-gray-800 mb-2">{property.name}</h1>
              <div className="flex items-center gap-2 text-gray-500 mb-4">
                <MapPin className="w-5 h-5" />
                <span className="text-lg">{property.location}</span>
              </div>

              <div className="text-4xl font-bold text-emerald-600 mb-6">
                {property.price_display || property.priceDisplay}
              </div>

              <div className="flex gap-6 py-4 border-y border-gray-200 mb-6">
                {property.bhk_type && (
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-800">{property.bhk_type}</div>
                    <div className="text-sm text-gray-500">Configuration</div>
                  </div>
                )}
                {property.bathrooms && (
                  <div className="text-center">
                    <div className="text-2xl font-bold text-gray-800">{property.bathrooms}</div>
                    <div className="text-sm text-gray-500">Bathrooms</div>
                  </div>
                )}
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-800">
                    {property.area_display || property.areaDisplay || `${property.area} sq ft`}
                  </div>
                  <div className="text-sm text-gray-500">Area</div>
                </div>
              </div>

              {/* Dimensions */}
              {property.dimensions && (property.dimensions.length || property.dimensions.width || property.dimensions.height) && (
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="text-lg font-bold text-gray-800 mb-2 flex items-center gap-2">
                    <Ruler className="w-5 h-5" />
                    Dimensions
                  </h3>
                  <div className="flex gap-4 text-gray-700">
                    {property.dimensions.length && (
                      <div>
                        <span className="text-sm text-gray-500">Length:</span>
                        <span className="ml-1 font-semibold">{property.dimensions.length} {property.dimensions.unit}</span>
                      </div>
                    )}
                    {property.dimensions.width && (
                      <div>
                        <span className="text-sm text-gray-500">Width:</span>
                        <span className="ml-1 font-semibold">{property.dimensions.width} {property.dimensions.unit}</span>
                      </div>
                    )}
                    {property.dimensions.height && (
                      <div>
                        <span className="text-sm text-gray-500">Height:</span>
                        <span className="ml-1 font-semibold">{property.dimensions.height} {property.dimensions.unit}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="mb-6">
                <h2 className="text-xl font-bold text-gray-800 mb-3">Description</h2>
                <p className="text-gray-600 leading-relaxed">{property.description}</p>
              </div>

              {/* Amenities */}
              {property.amenities && property.amenities.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-800 mb-3">Features & Amenities</h2>
                  <div className="grid grid-cols-2 gap-3">
                    {property.amenities.map((amenity, index) => (
                      <div key={index} className="flex items-center gap-2 text-gray-700">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                        <span>{amenity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Videos */}
              {property.videos && property.videos.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-800 mb-3 flex items-center gap-2">
                    <Video className="w-5 h-5" />
                    Property Videos
                  </h2>
                  <div className="grid grid-cols-1 gap-3">
                    {property.videos.map((video, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                              <Video className="w-6 h-6 text-blue-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-800">{video.fileName || video.name || `Video ${index + 1}`}</p>
                              <p className="text-sm text-gray-500">{formatFileSize(video.size)}</p>
                            </div>
                          </div>
                          <a
                            href={video.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                          >
                            View
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PDFs */}
              {property.pdfs && property.pdfs.length > 0 && (
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-800 mb-3 flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    Property Documents
                  </h2>
                  <div className="grid grid-cols-1 gap-3">
                    {property.pdfs.map((pdf, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                              <FileText className="w-6 h-6 text-red-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-800">{pdf.fileName || pdf.name || `Document ${index + 1}`}</p>
                              <p className="text-sm text-gray-500">{formatFileSize(pdf.size)}</p>
                            </div>
                          </div>
                          <a
                            href={pdf.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-red-600 hover:text-red-700 font-medium text-sm"
                          >
                            Download
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Property Details */}
              <div>
                <h2 className="text-xl font-bold text-gray-800 mb-3">Property Details</h2>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-gray-500">Property Type:</span>
                    <div className="font-semibold text-gray-800">{property.sub_type || property.subType}</div>
                  </div>
                  <div>
                    <span className="text-gray-500">Status:</span>
                    <div>
                      <span className={`inline-block px-2 py-1 rounded text-sm font-semibold ${
                        property.status === 'available' ? 'bg-green-100 text-green-700' :
                        property.status === 'sold' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {property.status.charAt(0).toUpperCase() + property.status.slice(1)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => onEdit(property)}
                  className="flex-1 flex items-center justify-center gap-2 bg-blue-500 text-white px-4 py-3 rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Edit2 className="w-5 h-5" />
                  Edit Property
                </button>
                <button
                  onClick={() => onDelete(property.id)}
                  className="flex-1 flex items-center justify-center gap-2 bg-red-500 text-white px-4 py-3 rounded-lg hover:bg-red-600 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                  Delete Property
                </button>
              </div>
            </div>
          </div>

          {/* Right Column - Contact Info */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg p-6 sticky top-8">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Contact Information</h3>
              
              {/* Primary Agent */}
              {property.primary_agent && (property.primary_agent.name || property.primary_agent.phone || property.primary_agent.whatsapp) && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-emerald-600" />
                    Primary Agent
                  </h4>
                  <div className="space-y-2">
                    {property.primary_agent.name && (
                      <div className="text-sm">
                        <span className="text-gray-500">Name:</span>
                        <p className="font-medium text-gray-800">{property.primary_agent.name}</p>
                      </div>
                    )}
                    {property.primary_agent.phone && (
                      <div className="text-sm">
                        <span className="text-gray-500">Phone:</span>
                        <p className="font-medium text-gray-800">{property.primary_agent.phone}</p>
                      </div>
                    )}
                    {property.primary_agent.whatsapp && (
                      <div className="text-sm">
                        <span className="text-gray-500">WhatsApp:</span>
                        <p className="font-medium text-gray-800">{property.primary_agent.whatsapp}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sub Agents */}
              {property.sub_agents && property.sub_agents.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-700 mb-3">Sub Agents</h4>
                  {property.sub_agents.map((agent, index) => (
                    agent.name || agent.phone || agent.whatsapp ? (
                      <div key={index} className="mb-4 p-3 bg-gray-50 rounded-lg">
                        <p className="text-xs text-gray-500 mb-2">Agent {index + 1}</p>
                        <div className="space-y-1">
                          {agent.name && <p className="text-sm font-medium text-gray-800">{agent.name}</p>}
                          {agent.phone && <p className="text-sm text-gray-600">📞 {agent.phone}</p>}
                          {agent.whatsapp && <p className="text-sm text-gray-600">💬 {agent.whatsapp}</p>}
                        </div>
                      </div>
                    ) : null
                  ))}
                </div>
              )}

              {/* Owner */}
              {property.owner && (property.owner.name || property.owner.phone || property.owner.whatsapp) && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                    <Home className="w-4 h-4 text-blue-600" />
                    Owner
                  </h4>
                  <div className="space-y-2">
                    {property.owner.name && (
                      <div className="text-sm">
                        <span className="text-gray-500">Name:</span>
                        <p className="font-medium text-gray-800">{property.owner.name}</p>
                      </div>
                    )}
                    {property.owner.phone && (
                      <div className="text-sm">
                        <span className="text-gray-500">Phone:</span>
                        <p className="font-medium text-gray-800">{property.owner.phone}</p>
                      </div>
                    )}
                    {property.owner.whatsapp && (
                      <div className="text-sm">
                        <span className="text-gray-500">WhatsApp:</span>
                        <p className="font-medium text-gray-800">{property.owner.whatsapp}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {property.email && (
                <div className="mb-6">
                  <h4 className="font-semibold text-gray-700 mb-2">Email</h4>
                  <p className="text-sm text-gray-600">{property.email}</p>
                </div>
              )}

              <button className="w-full bg-emerald-600 text-white py-3 rounded-lg font-medium hover:bg-emerald-700 transition-colors">
                Contact Agent
              </button>

              {/* Media Summary */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <h4 className="font-semibold text-gray-800 mb-3">Media</h4>
                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex items-center justify-between">
                    <span>Images:</span>
                    <span className="font-medium">{property.images?.length || 0}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Videos:</span>
                    <span className="font-medium">{property.videos?.length || 0}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Documents:</span>
                    <span className="font-medium">{property.pdfs?.length || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PropertyManager;