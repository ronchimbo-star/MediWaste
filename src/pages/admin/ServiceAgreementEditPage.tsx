import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { useSiteSettings } from '../../hooks/useSiteSettings';
import { Save, Send, ExternalLink, Plus, Trash2, Eye, X, Building2, History, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { useToastContext } from '../../contexts/ToastContext';
import AdminLayout from '../../components/admin/AdminLayout';
import CustomAgreementRenderer, { parseCustomContent } from '../../components/admin/CustomAgreementRenderer';

interface VersionSnapshot {
  client_name: string;
  client_address: string;
  contact_name: string;
  contact_email: string;
  collection_frequency: string;
  containers: string;
  waste_types: string[];
  waste_items: { description: string; frequency: string }[];
  annual_value: number;
  start_date: string | null;
  end_date: string | null;
  initial_term_months: number;
  payment_terms_days: number;
  status: string;
}

interface AgreementVersion {
  id: string;
  version_number: number;
  snapshot: VersionSnapshot;
  sent_to_client_at: string | null;
  created_at: string;
}

interface WasteItem {
  description: string;
  frequency: string;
}

interface CompanyOverrides {
  override_company_name: string;
  override_company_address: string;
  override_company_number: string;
  override_carrier_licence: string;
  override_contact_name: string;
  override_contact_email: string;
  override_contact_phone: string;
  override_contact_position: string;
}

interface CustomContentState {
  title: string;
  intro: string;
  sections: { heading: string; paragraphs?: string[]; bullets?: string[]; table?: string[][] }[];
}

interface AgreementForm {
  client_name: string;
  client_address: string;
  collection_address: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  waste_types: string[];
  waste_items: WasteItem[];
  collection_frequency: string;
  containers: string;
  initial_term_months: number;
  payment_terms_days: number;
  bin_rental: boolean;
  start_date: string;
  effective_date: string;
  annual_value: string;
  status: string;
  notes: string;
  overrides: CompanyOverrides;
  use_custom_content: boolean;
}

const emptyOverrides: CompanyOverrides = {
  override_company_name: '',
  override_company_address: '',
  override_company_number: '',
  override_carrier_licence: '',
  override_contact_name: '',
  override_contact_email: '',
  override_contact_phone: '',
  override_contact_position: '',
};

export default function ServiceAgreementEditPage() {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const { settings } = useSiteSettings();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [secureToken, setSecureToken] = useState('');
  const [agreementNumber, setAgreementNumber] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [versions, setVersions] = useState<AgreementVersion[]>([]);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [expandedVersion, setExpandedVersion] = useState<number | null>(null);
  const [currentVersionNum, setCurrentVersionNum] = useState(1);

  const [form, setForm] = useState<AgreementForm>({
    client_name: '',
    client_address: '',
    collection_address: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    waste_types: [],
    waste_items: [],
    collection_frequency: 'Monthly',
    containers: 'Supplied by MediWaste',
    initial_term_months: 12,
    payment_terms_days: 14,
    bin_rental: false,
    start_date: '',
    effective_date: new Date().toISOString().split('T')[0],
    annual_value: '',
    status: 'draft',
    notes: '',
    overrides: { ...emptyOverrides },
    use_custom_content: false
  });

  const [showAiBuilder, setShowAiBuilder] = useState(false);
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiExtraInstructions, setAiExtraInstructions] = useState('');
  const [aiAmendText, setAiAmendText] = useState('');
  const [aiBuilding, setAiBuilding] = useState(false);
  const [customContent, setCustomContent] = useState<CustomContentState | null>(null);
  const [customPreviewMode, setCustomPreviewMode] = useState(false);

  // Resolved company details: override if non-empty, otherwise fall back to site_settings
  const companyName = form.overrides.override_company_name || settings?.company_legal_name || 'MediWaste LTD';
  const companyAddress = form.overrides.override_company_address || settings?.company_registered_address || '';
  const companyNumber = form.overrides.override_company_number || settings?.company_number || '';
  const carrierLicence = form.overrides.override_carrier_licence || settings?.waste_carrier_licence || 'CBDU542939';
  const contactName = form.overrides.override_contact_name || settings?.company_contact_name || 'Sarah Benson';
  const contactEmail = form.overrides.override_contact_email || settings?.company_contact_email || 'sarah.benson@mediwaste.co.uk';
  const contactPhone = form.overrides.override_contact_phone || settings?.company_contact_phone || '01322 879 713';
  const contactPosition = form.overrides.override_contact_position || settings?.company_contact_position || 'Key Account Manager';

  const wasteTypeOptions = [
    'Sharps waste',
    'Clinical waste bags',
    'Pharmaceutical waste',
    'Cytotoxic waste',
    'Anatomical waste',
    'Dental amalgam',
    'X-ray chemicals'
  ];

  useEffect(() => {
    if (!authLoading && user && id && id !== 'create') {
      fetchAgreement();
      fetchVersions();
    }
  }, [id, user, authLoading]);

  const fetchAgreement = async () => {
    if (!id || id === 'create') return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('service_agreements')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;

      if (data) {
        setForm({
          client_name: data.client_name,
          client_address: data.client_address,
          collection_address: data.collection_address || '',
          contact_name: data.contact_name,
          contact_email: data.contact_email,
          contact_phone: data.contact_phone,
          waste_types: data.waste_types || [],
          waste_items: data.waste_items || [],
          collection_frequency: data.collection_frequency,
          containers: data.containers,
          initial_term_months: data.initial_term_months,
          payment_terms_days: data.payment_terms_days,
          bin_rental: data.bin_rental,
          start_date: data.start_date || '',
          effective_date: data.effective_date || new Date().toISOString().split('T')[0],
          annual_value: data.annual_value?.toString() || '',
          status: data.status,
          notes: data.notes || '',
          use_custom_content: data.use_custom_content || false,
          overrides: {
            override_company_name: data.override_company_name || '',
            override_company_address: data.override_company_address || '',
            override_company_number: data.override_company_number || '',
            override_carrier_licence: data.override_carrier_licence || '',
            override_contact_name: data.override_contact_name || '',
            override_contact_email: data.override_contact_email || '',
            override_contact_phone: data.override_contact_phone || '',
            override_contact_position: data.override_contact_position || '',
          }
        });
        setSecureToken(data.secure_token);
        setAgreementNumber(data.agreement_number);
        setCurrentVersionNum(data.current_version || 1);
        setCustomContent(parseCustomContent(data.custom_content));
        setAiSourceText(data.custom_instructions || '');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchVersions = async () => {
    if (!id || id === 'create') return;
    try {
      const { data, error } = await supabase
        .from('service_agreement_versions')
        .select('*')
        .eq('agreement_id', id)
        .order('version_number', { ascending: false });
      if (error) throw error;
      setVersions(data || []);
    } catch (err: any) {
      console.error('Error fetching versions:', err);
    }
  };

  const createVersionSnapshot = async (agreementId: string, versionNum: number, wasSent: boolean) => {
    const snapshot: VersionSnapshot = {
      client_name: form.client_name,
      client_address: form.client_address,
      contact_name: form.contact_name,
      contact_email: form.contact_email,
      collection_frequency: form.collection_frequency,
      containers: form.containers,
      waste_types: form.waste_types,
      waste_items: form.waste_items,
      annual_value: parseFloat(form.annual_value) || 0,
      start_date: form.start_date || null,
      end_date: null,
      initial_term_months: form.initial_term_months,
      payment_terms_days: form.payment_terms_days,
      status: wasSent ? 'sent' : form.status,
    };

    if (form.start_date) {
      const sd = new Date(form.start_date);
      const ed = new Date(sd);
      ed.setMonth(ed.getMonth() + form.initial_term_months);
      snapshot.end_date = ed.toISOString().split('T')[0];
    }

    const { error } = await supabase.from('service_agreement_versions').insert({
      agreement_id: agreementId,
      version_number: versionNum,
      snapshot,
      sent_to_client_at: wasSent ? new Date().toISOString() : null,
    });
    if (error) console.error('Error saving version snapshot:', error);
  };

  const generateAgreementNumber = () => {
    const prefix = 'SLA';
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}-${year}-${random}`;
  };

  const generateSecureToken = () => {
    return btoa(Math.random().toString(36).substring(2) + Date.now().toString(36));
  };

  const handleWasteTypeToggle = (wasteType: string) => {
    setForm((prev) => ({
      ...prev,
      waste_types: prev.waste_types.includes(wasteType)
        ? prev.waste_types.filter((t) => t !== wasteType)
        : [...prev.waste_types, wasteType]
    }));
  };

  const addWasteItem = () => {
    setForm((prev) => ({
      ...prev,
      waste_items: [...prev.waste_items, { description: '', frequency: 'Monthly' }]
    }));
  };

  const updateWasteItem = (index: number, field: keyof WasteItem, value: string) => {
    setForm((prev) => ({
      ...prev,
      waste_items: prev.waste_items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    }));
  };

  const removeWasteItem = (index: number) => {
    setForm((prev) => ({
      ...prev,
      waste_items: prev.waste_items.filter((_, i) => i !== index)
    }));
  };

  const handleSave = async (newStatus?: string) => {
    if (!user) return;

    setError('');
    setSaving(true);

    try {
      const statusToUse = newStatus || form.status;
      let savedId: string | null = null;
      let savedToken: string = '';
      let savedAgreementNumber: string = '';

      if (id && id !== 'create') {
        const { data, error } = await supabase
          .from('service_agreements')
          .update({
            client_name: form.client_name,
            client_address: form.client_address,
            collection_address: form.collection_address,
            contact_name: form.contact_name,
            contact_email: form.contact_email,
            contact_phone: form.contact_phone,
            waste_types: form.waste_types,
            waste_items: form.waste_items,
            collection_frequency: form.collection_frequency,
            containers: form.containers,
            initial_term_months: form.initial_term_months,
            payment_terms_days: form.payment_terms_days,
            bin_rental: form.bin_rental,
            start_date: form.start_date,
            effective_date: form.effective_date || null,
            annual_value: parseFloat(form.annual_value) || 0,
            status: statusToUse,
            notes: form.notes,
            use_custom_content: form.use_custom_content,
            override_company_name: form.overrides.override_company_name || null,
            override_company_address: form.overrides.override_company_address || null,
            override_company_number: form.overrides.override_company_number || null,
            override_carrier_licence: form.overrides.override_carrier_licence || null,
            override_contact_name: form.overrides.override_contact_name || null,
            override_contact_email: form.overrides.override_contact_email || null,
            override_contact_phone: form.overrides.override_contact_phone || null,
            override_contact_position: form.overrides.override_contact_position || null,
            updated_at: new Date().toISOString()
          })
          .eq('id', id)
          .select('id, secure_token, agreement_number')
          .single();

        if (error) throw error;
        savedId = id;
        savedToken = data.secure_token;
        savedAgreementNumber = data.agreement_number;
      } else {
        const newAgreementNumber = generateAgreementNumber();
        const newSecureToken = generateSecureToken();

        let endDate = null;
        if (form.start_date) {
          const startDate = new Date(form.start_date);
          const endDateCalc = new Date(startDate);
          endDateCalc.setMonth(endDateCalc.getMonth() + form.initial_term_months);
          endDate = endDateCalc.toISOString().split('T')[0];
        }

        const { data, error } = await supabase.from('service_agreements').insert({
          client_name: form.client_name,
          client_address: form.client_address,
          collection_address: form.collection_address,
          contact_name: form.contact_name,
          contact_email: form.contact_email,
          contact_phone: form.contact_phone,
          waste_types: form.waste_types,
          waste_items: form.waste_items,
          collection_frequency: form.collection_frequency,
          containers: form.containers,
          initial_term_months: form.initial_term_months,
          payment_terms_days: form.payment_terms_days,
          bin_rental: form.bin_rental,
          start_date: form.start_date,
          effective_date: form.effective_date || null,
          annual_value: parseFloat(form.annual_value) || 0,
          agreement_number: newAgreementNumber,
          secure_token: newSecureToken,
          end_date: endDate,
          status: statusToUse,
          notes: form.notes,
          created_by: user.id,
          use_custom_content: form.use_custom_content,
          override_company_name: form.overrides.override_company_name || null,
          override_company_address: form.overrides.override_company_address || null,
          override_company_number: form.overrides.override_company_number || null,
          override_carrier_licence: form.overrides.override_carrier_licence || null,
          override_contact_name: form.overrides.override_contact_name || null,
          override_contact_email: form.overrides.override_contact_email || null,
          override_contact_phone: form.overrides.override_contact_phone || null,
          override_contact_position: form.overrides.override_contact_position || null,
        }).select('id, secure_token, agreement_number').single();

        if (error) throw error;
        savedId = data.id;
        savedToken = data.secure_token;
        savedAgreementNumber = data.agreement_number;
      }

      // Save version snapshot
      if (savedId) {
        const wasSent = statusToUse === 'sent';
        const newVersionNum = (id && id !== 'create') ? currentVersionNum + 1 : 1;
        await createVersionSnapshot(savedId, newVersionNum, wasSent);
        if (id && id !== 'create') {
          await supabase.from('service_agreements').update({ current_version: newVersionNum }).eq('id', savedId);
        }
      }

      if (statusToUse === 'sent' && savedId) {
        await sendAgreementEmail(savedToken, savedAgreementNumber);
      }

      navigate('/admin/service-agreements');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const sendAgreementEmail = async (token: string, agreementNum: string) => {
    if (!form.contact_email) {
      throw new Error('Client contact email is required to send the agreement');
    }
    const agreementUrl = `${window.location.origin}/service-agreement/${token}`;
    const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-service-agreement-email`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        to: form.contact_email,
        client_name: form.client_name,
        contact_name: form.contact_name,
        agreement_number: agreementNum,
        agreement_url: agreementUrl,
      }),
    });
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.error || `Email send failed (${response.status})`);
    }
    toast.success(`Agreement link emailed to ${form.contact_email}`);
  };

  const handleSendToClient = async () => {
    await handleSave('sent');
  };

  const callAgreementAi = async (mode: 'generate' | 'amend') => {
    if (!id || id === 'create') {
      toast.error('Save the agreement as a draft first, then use the AI builder');
      return;
    }
    setAiBuilding(true);
    setError('');
    try {
      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-agreement-content`;
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          agreementId: id,
          mode,
          sourceText: aiSourceText,
          extraInstructions: mode === 'amend' ? aiAmendText : aiExtraInstructions,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.error) {
        throw new Error(result.error || `Request failed (${response.status})`);
      }
      const parsed = parseCustomContent(result.content);
      if (!parsed) throw new Error('The AI returned an empty agreement');
      setCustomContent(parsed);
      setForm((prev) => ({ ...prev, use_custom_content: true }));
      setAiAmendText('');
      toast.success(mode === 'amend' ? 'Agreement amended' : 'Custom agreement generated');
    } catch (err: any) {
      const message = typeof err?.message === 'string' ? err.message : 'AI generation failed';
      setError(message);
      toast.error(message);
    } finally {
      setAiBuilding(false);
    }
  };

  const getPublicUrl = () => {
    if (!secureToken) return '';
    return `${window.location.origin}/service-agreement/${secureToken}`;
  };

  const copyToClipboard = () => {
    const url = getPublicUrl();
    navigator.clipboard.writeText(url);
    toast.success('Link copied to clipboard');
  };

  if (loading) {
    return (
      <AdminLayout pageTitle={id && id !== 'create' ? 'Edit Agreement' : 'New Agreement'} breadcrumbs={[{ label: 'Dashboard', path: '/admin' }, { label: 'Service Agreements', path: '/admin/service-agreements' }, { label: id && id !== 'create' ? 'Edit Agreement' : 'New Agreement' }]}>
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle={id && id !== 'create' ? 'Edit Agreement' : 'New Agreement'} breadcrumbs={[{ label: 'Dashboard', path: '/admin' }, { label: 'Service Agreements', path: '/admin/service-agreements' }, { label: id && id !== 'create' ? 'Edit Agreement' : 'New Agreement' }]}>
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {id && id !== 'create' ? 'Edit Service Agreement' : 'Create Service Agreement'}
              </h1>
              {agreementNumber && (
                <p className="text-gray-600">Agreement #{agreementNumber}</p>
              )}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPreview(true)}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>
              {secureToken && (
                <button
                  onClick={copyToClipboard}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  Copy Link
                </button>
              )}
              <button
                onClick={() => handleSave()}
                disabled={saving}
                className="flex items-center gap-2 bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                onClick={handleSendToClient}
                disabled={saving}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Send to Client
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded">
            <p className="text-red-700">{error}</p>
          </div>
        )}

        {/* Form */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
          <div className="space-y-8">
            {/* Client Information */}
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Client Information</h2>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Business Name *
                  </label>
                  <input
                    type="text"
                    value={form.client_name}
                    onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Business Address *
                  </label>
                  <input
                    type="text"
                    value={form.client_address}
                    onChange={(e) => setForm({ ...form, client_address: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Collection Address
                  </label>
                  <input
                    type="text"
                    value={form.collection_address}
                    onChange={(e) => setForm({ ...form, collection_address: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="Leave blank if same as business address"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Contact Name *
                  </label>
                  <input
                    type="text"
                    value={form.contact_name}
                    onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={form.contact_email}
                    onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={form.contact_phone}
                    onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    required
                  />
                </div>
              </div>
            </div>

            {/* Service Details */}
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Service Details</h2>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Waste Types *
                </label>
                <div className="grid md:grid-cols-2 gap-3">
                  {wasteTypeOptions.map((wasteType) => (
                    <label key={wasteType} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.waste_types.includes(wasteType)}
                        onChange={() => handleWasteTypeToggle(wasteType)}
                        className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                      />
                      <span className="text-sm text-gray-700">{wasteType}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-sm font-medium text-gray-700">
                    Waste Collection Items *
                  </label>
                  <button
                    type="button"
                    onClick={addWasteItem}
                    className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700 font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    Add Item
                  </button>
                </div>

                <div className="space-y-3">
                  {form.waste_items.map((item, index) => (
                    <div key={index} className="flex gap-3 items-start">
                      <div className="flex-1">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => updateWasteItem(index, 'description', e.target.value)}
                          placeholder="e.g., Clinical waste bins (60L)"
                          className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                        />
                      </div>
                      <div className="w-48">
                        <select
                          value={item.frequency}
                          onChange={(e) => updateWasteItem(index, 'frequency', e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                        >
                          <option>Weekly</option>
                          <option>Fortnightly</option>
                          <option>Monthly</option>
                          <option>Quarterly</option>
                          <option>On-demand</option>
                          <option>Adhoc</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeWasteItem(index)}
                        className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                  {form.waste_items.length === 0 && (
                    <p className="text-sm text-gray-500 italic">No waste items added yet. Click "Add Item" to add waste collection items.</p>
                  )}
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Collection Frequency *
                  </label>
                  <select
                    value={form.collection_frequency}
                    onChange={(e) => setForm({ ...form, collection_frequency: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  >
                    <option>Weekly</option>
                    <option>Fortnightly</option>
                    <option>Monthly</option>
                    <option>Quarterly</option>
                    <option>On-demand (Flexi-4)</option>
                    <option>Adhoc</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Containers *
                  </label>
                  <input
                    type="text"
                    value={form.containers}
                    onChange={(e) => setForm({ ...form, containers: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder="e.g., Supplied by MediWaste, BYOB - 60L bins"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Effective Date
                    <span className="text-gray-400 font-normal ml-2">Date the agreement is dated</span>
                  </label>
                  <input
                    type="date"
                    value={form.effective_date}
                    onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Set this to the date the agreement should be dated, even if you're creating it later.</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Annual Value (£)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.annual_value}
                    onChange={(e) => setForm({ ...form, annual_value: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Terms */}
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-4">Agreement Terms</h2>
              <div className="grid md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Initial Term (months)
                  </label>
                  <input
                    type="number"
                    value={form.initial_term_months}
                    onChange={(e) => setForm({ ...form, initial_term_months: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Terms (days)
                  </label>
                  <input
                    type="number"
                    value={form.payment_terms_days}
                    onChange={(e) => setForm({ ...form, payment_terms_days: parseInt(e.target.value) })}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer mt-8">
                    <input
                      type="checkbox"
                      checked={form.bin_rental}
                      onChange={(e) => setForm({ ...form, bin_rental: e.target.checked })}
                      className="w-4 h-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                    />
                    <span className="text-sm font-medium text-gray-700">Bin Rental Applies</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Company Details Overrides */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Building2 className="w-5 h-5 text-gray-700" />
                <h2 className="text-xl font-bold text-gray-900">Company Details</h2>
              </div>
              <p className="text-sm text-gray-500 mb-4">These appear on the agreement document. Defaults are pulled from Site Settings — leave any field blank to use the default. Override only the fields you need to change for this specific agreement.</p>
              <div className="space-y-4">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Company Name
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_legal_name || 'MediWaste LTD'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_company_name}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_company_name: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_legal_name || 'MediWaste LTD'}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Company Number
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_number || '15821509'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_company_number}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_company_number: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_number || '15821509'}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Registered Address
                    <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_registered_address || '—'}</span>
                  </label>
                  <textarea
                    value={form.overrides.override_company_address}
                    onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_company_address: e.target.value } })}
                    rows={2}
                    className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                    placeholder={settings?.company_registered_address || 'Enter registered address'}
                  />
                </div>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Waste Carrier Licence
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.waste_carrier_licence || 'CBDU542939'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_carrier_licence}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_carrier_licence: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.waste_carrier_licence || 'CBDU542939'}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Name
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_contact_name || 'Sarah Benson'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_contact_name}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_contact_name: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_contact_name || 'Sarah Benson'}
                    />
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Position
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_contact_position || 'Key Account Manager'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_contact_position}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_contact_position: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_contact_position || 'Key Account Manager'}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Email
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_contact_email || '—'}</span>
                    </label>
                    <input
                      type="email"
                      value={form.overrides.override_contact_email}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_contact_email: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_contact_email || ''}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Contact Phone
                      <span className="text-gray-400 font-normal ml-2">Default: {settings?.company_contact_phone || '—'}</span>
                    </label>
                    <input
                      type="text"
                      value={form.overrides.override_contact_phone}
                      onChange={(e) => setForm({ ...form, overrides: { ...form.overrides, override_contact_phone: e.target.value } })}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder={settings?.company_contact_phone || ''}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* AI Custom Agreement Builder */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-5 h-5 text-gray-700" />
                <h2 className="text-xl font-bold text-gray-900">Customise with AI</h2>
                {form.use_custom_content && customContent && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-700">Custom agreement active</span>
                )}
              </div>
              <p className="text-sm text-gray-500 mb-4">
                Paste the client's emails, your quotes and any instructions — the AI builds a bespoke agreement document
                (pricing, specific waste streams, exclusions and all). When active, the client's agreement page shows this
                custom document instead of the standard template. Save the agreement as a draft first, then generate.
              </p>

              <div className="flex flex-wrap gap-3 mb-6">
                <button
                  type="button"
                  onClick={() => setShowAiBuilder(!showAiBuilder)}
                  className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                >
                  {showAiBuilder ? 'Hide builder' : (form.use_custom_content && customContent ? 'Edit source materials' : 'Open builder')}
                </button>
                {form.use_custom_content && customContent && (
                  <button
                    type="button"
                    onClick={() => setCustomPreviewMode(!customPreviewMode)}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                    {customPreviewMode ? 'Preview standard template' : 'Preview custom document'}
                  </button>
                )}
                {form.use_custom_content && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, use_custom_content: false })}
                    className="px-4 py-2 text-red-600 border border-red-200 rounded hover:bg-red-50 transition-colors"
                  >
                    Use standard template instead
                  </button>
                )}
              </div>

              {showAiBuilder && (
                <div className="border border-gray-200 rounded-lg p-6 bg-gray-50 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Source materials (emails, quotes, instructions)
                    </label>
                    <textarea
                      value={aiSourceText}
                      onChange={(e) => setAiSourceText(e.target.value)}
                      rows={12}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent font-mono text-sm"
                      placeholder="Paste the email history, quotes and any instructions here..."
                    />
                    <p className="text-xs text-gray-500 mt-1">These are stored with the agreement and reused when the AI amends it later.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Additional instructions (optional)
                    </label>
                    <textarea
                      value={aiExtraInstructions}
                      onChange={(e) => setAiExtraInstructions(e.target.value)}
                      rows={4}
                      className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      placeholder="e.g. Include the per-collection pricing incl. VAT, exclude sanitary waste, client supplies own sharps bins..."
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => callAgreementAi('generate')}
                    disabled={aiBuilding || !id || id === 'create'}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    {aiBuilding ? 'Building agreement...' : 'Generate custom agreement'}
                  </button>

                  {form.use_custom_content && customContent && (
                    <div className="pt-4 border-t border-gray-200">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Amend the existing custom agreement
                      </label>
                      <textarea
                        value={aiAmendText}
                        onChange={(e) => setAiAmendText(e.target.value)}
                        rows={4}
                        className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                        placeholder="e.g. Change the fee to £160.00 + VAT per collection and add a 3-5 working days supply delivery clause"
                      />
                      <button
                        type="button"
                        onClick={() => callAgreementAi('amend')}
                        disabled={aiBuilding || !aiAmendText.trim()}
                        className="mt-3 flex items-center gap-2 bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
                      >
                        <Sparkles className="w-4 h-4" />
                        {aiBuilding ? 'Amending...' : 'Apply amendment'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Internal Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Internal Notes
              </label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="Internal notes (not visible to client)"
              />
            </div>

            {/* Version History */}
            {id && id !== 'create' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <History className="w-5 h-5 text-gray-700" />
                    <h2 className="text-xl font-bold text-gray-900">Version History</h2>
                    <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-600">
                      {versions.length} version{versions.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVersionHistory(!showVersionHistory)}
                    className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
                  >
                    {showVersionHistory ? 'Hide' : 'Show'} details
                    {showVersionHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {versions.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">No previous versions. The first version snapshot will be created when you save.</p>
                ) : (
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left font-medium text-gray-600">Version</th>
                          <th className="px-4 py-2 text-left font-medium text-gray-600">Date</th>
                          <th className="px-4 py-2 text-left font-medium text-gray-600">Status</th>
                          <th className="px-4 py-2 text-left font-medium text-gray-600">Client</th>
                          <th className="px-4 py-2 text-left font-medium text-gray-600">Annual Value</th>
                          {showVersionHistory && <th className="px-4 py-2 text-left font-medium text-gray-600">Details</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {versions.map((v) => {
                          const snap = v.snapshot;
                          const isLatest = v.version_number === currentVersionNum;
                          const isExpanded = expandedVersion === v.version_number;
                          return (
                            <React.Fragment key={v.id}>
                              <tr className={isLatest ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    onClick={() => showVersionHistory && setExpandedVersion(isExpanded ? null : v.version_number)}
                                    className="font-medium text-gray-900"
                                  >
                                    v{v.version_number}
                                    {isLatest && <span className="ml-2 text-xs text-blue-600 font-normal">(current)</span>}
                                  </button>
                                </td>
                                <td className="px-4 py-3 text-gray-600">
                                  {new Date(v.created_at).toLocaleDateString('en-GB')}
                                  {v.sent_to_client_at && (
                                    <span className="block text-xs text-blue-600">Sent {new Date(v.sent_to_client_at).toLocaleDateString('en-GB')}</span>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                                    snap.status === 'sent' ? 'bg-blue-100 text-blue-700' :
                                    snap.status === 'accepted' ? 'bg-green-100 text-green-700' :
                                    snap.status === 'declined' ? 'bg-red-100 text-red-700' :
                                    'bg-gray-100 text-gray-700'
                                  }`}>
                                    {snap.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-gray-700">{snap.client_name}</td>
                                <td className="px-4 py-3 text-gray-700">£{snap.annual_value?.toFixed(2) || '0.00'}</td>
                                {showVersionHistory && (
                                  <td className="px-4 py-3 text-gray-400">
                                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                  </td>
                                )}
                              </tr>
                              {showVersionHistory && isExpanded && (
                                <tr className="bg-gray-50">
                                  <td colSpan={6} className="px-4 py-4">
                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                      <div><span className="font-medium text-gray-600">Contact:</span> {snap.contact_name} ({snap.contact_email})</div>
                                      <div><span className="font-medium text-gray-600">Frequency:</span> {snap.collection_frequency}</div>
                                      <div><span className="font-medium text-gray-600">Start Date:</span> {snap.start_date ? new Date(snap.start_date).toLocaleDateString('en-GB') : '—'}</div>
                                      <div><span className="font-medium text-gray-600">End Date:</span> {snap.end_date ? new Date(snap.end_date).toLocaleDateString('en-GB') : '—'}</div>
                                      <div><span className="font-medium text-gray-600">Term:</span> {snap.initial_term_months} months</div>
                                      <div><span className="font-medium text-gray-600">Payment Terms:</span> {snap.payment_terms_days} days</div>
                                      <div className="col-span-2"><span className="font-medium text-gray-600">Waste Types:</span> {snap.waste_types?.join(', ') || '—'}</div>
                                      {snap.waste_items && snap.waste_items.length > 0 && (
                                        <div className="col-span-2">
                                          <span className="font-medium text-gray-600">Waste Items:</span>
                                          <ul className="list-disc pl-5 mt-1">
                                            {snap.waste_items.map((item, i) => (
                                              <li key={i}>{item.description} — {item.frequency}</li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-5xl w-full my-8 relative">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between rounded-t-lg z-10">
              <h2 className="text-2xl font-bold text-gray-900">Agreement Preview</h2>
              <button
                onClick={() => setShowPreview(false)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-8 max-h-[80vh] overflow-y-auto">
              {/* Agreement Document Preview */}
              {customPreviewMode && customContent && form.use_custom_content ? (
                <div className="bg-white rounded-lg border border-gray-200 p-8 md:p-12">
                  <div className="flex justify-between items-start mb-8 pb-8 border-b">
                    <div>
                      <img src="/new-mediwaste-logoV1.svg" alt="MediWaste" className="h-12 mb-4" />
                      <p className="text-sm text-gray-600">Agreement No: {agreementNumber || 'SLA-XXXX-XXXX'}</p>
                      <p className="text-sm text-gray-600">Date: {form.effective_date ? new Date(form.effective_date).toLocaleDateString('en-GB') : new Date().toLocaleDateString()}</p>
                    </div>
                  </div>
                  <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">{customContent.title || 'Service Agreement'}</h1>
                  <div className="space-y-8 text-gray-700">
                    <div>
                      <p className="font-semibold text-gray-900 mb-4">This Service Agreement is made between:</p>
                      <div className="mb-6">
                        <p className="font-semibold text-gray-900">Supplier:</p>
                        <p>{companyName}</p>
                        <p>{companyAddress}</p>
                        <p>Company No: {companyNumber}</p>
                        <p>Contact: {contactName} – {contactEmail} / {contactPhone}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">Client:</p>
                        <p className="font-medium">{form.client_name || '[Client Name]'}</p>
                        <p>{form.client_address || '[Client Address]'}</p>
                        <p>Contact: {form.contact_name || '[Contact Name]'} – {form.contact_email || '[Email]'} / {form.contact_phone || '[Phone]'}</p>
                      </div>
                    </div>
                    <CustomAgreementRenderer content={customContent} />
                    <div className="mt-12 pt-8 border-t">
                      <p className="text-sm text-gray-500">Signature blocks appear on the client's agreement page.</p>
                    </div>
                  </div>
                </div>
              ) : (
              <div className="bg-white rounded-lg border border-gray-200 p-8 md:p-12">
                {/* Header */}
                <div className="flex justify-between items-start mb-8 pb-8 border-b">
                  <div>
                    <img
                      src="/new-mediwaste-logoV1.svg"
                      alt="MediWaste"
                      className="h-12 mb-4"
                    />
                    <p className="text-sm text-gray-600">Agreement No: {agreementNumber || 'SLA-XXXX-XXXX'}</p>
                    <p className="text-sm text-gray-600">Date: {form.effective_date ? new Date(form.effective_date).toLocaleDateString('en-GB') : new Date().toLocaleDateString()}</p>
                  </div>
                </div>

                {/* Title */}
                <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">
                  Service Agreement
                </h1>

                <div className="space-y-8 text-gray-700">
                  {/* Parties */}
                  <div>
                    <p className="font-semibold text-gray-900 mb-4">This Service Agreement is made between:</p>

                    <div className="mb-6">
                      <p className="font-semibold text-gray-900">Supplier:</p>
                      <p>{companyName}</p>
                      <p>{companyAddress}</p>
                      <p>Company No: {companyNumber}</p>
                      <p>Contact: {contactName} – {contactEmail} / {contactPhone}</p>
                    </div>

                    <div>
                      <p className="font-semibold text-gray-900">Client:</p>
                      <p className="font-medium">{form.client_name || '[Client Name]'}</p>
                      <p>{form.client_address || '[Client Address]'}</p>
                      <p>Contact: {form.contact_name || '[Contact Name]'} – {form.contact_email || '[Email]'} / {form.contact_phone || '[Phone]'}</p>
                    </div>
                  </div>

                  {/* Section 1 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">1. Services Provided</h2>
                    <p className="mb-2">{companyName} agrees to provide the following waste collection and disposal services:</p>

                    {form.collection_address && (
                      <div className="mb-4 p-3 bg-gray-50 rounded border border-gray-200">
                        <p className="font-semibold text-gray-900">Collection Address:</p>
                        <p className="text-gray-700">{form.collection_address}</p>
                      </div>
                    )}

                    {form.waste_items.length > 0 ? (
                      <div className="mb-4">
                        <p className="font-semibold mb-2">Waste Collection Items:</p>
                        <ul className="list-disc pl-6 space-y-1">
                          {form.waste_items.map((item, index) => (
                            <li key={index}>
                              <span className="font-medium">{item.description || '[Description]'}</span> - <span className="text-gray-600">{item.frequency}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <ul className="list-disc pl-6 space-y-2">
                        <li>
                          <span className="font-semibold">Waste types:</span>{' '}
                          {form.waste_types.length > 0 ? form.waste_types.join(', ') : '[None selected]'}
                        </li>
                        <li>
                          <span className="font-semibold">Collection frequency:</span> {form.collection_frequency}
                        </li>
                      </ul>
                    )}

                    <ul className="list-disc pl-6 space-y-2 mt-2">
                      <li>
                        <span className="font-semibold">Containers:</span> {form.containers}
                      </li>
                      <li>
                        <span className="font-semibold">Documentation:</span> Full hazardous waste consignment notes, waste transfer notes, and online compliance dashboard access.
                      </li>
                    </ul>
                  </div>

                  {/* Section 2 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">2. Term & Cancellation</h2>
                    <ul className="list-disc pl-6 space-y-2">
                      <li>
                        <span className="font-semibold">Initial term:</span> {form.initial_term_months} months from the first collection date (if scheduled service). For Flexi/on-demand plans, the agreement is valid for {form.initial_term_months} months from the date of invoice.
                      </li>
                      <li>
                        <span className="font-semibold">Cancellation:</span> 30 days' written notice. Unused prepaid collections will be refunded pro-rata, minus a £25 admin fee.
                      </li>
                      {form.bin_rental && (
                        <li>
                          <span className="font-semibold">Bin rental:</span> Rolling monthly contract – 30 days' notice to cancel.
                        </li>
                      )}
                    </ul>
                  </div>

                  {/* Section 3 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">3. Payment Terms</h2>
                    <ul className="list-disc pl-6 space-y-2">
                      <li>Invoices are due within {form.payment_terms_days} days of issue.</li>
                      <li>Late payments may incur a 5% late fee and suspension of service.</li>
                      <li>For Flexi plans, payment is required before the first collection.</li>
                    </ul>
                  </div>

                  {/* Section 4 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">4. Client Obligations</h2>
                    <ul className="list-disc pl-6 space-y-2">
                      <li>Store all waste securely in appropriate containers.</li>
                      <li>Do not overfill containers.</li>
                      <li>Inform {companyName} of any changes to waste types or volumes.</li>
                    </ul>
                  </div>

                  {/* Section 5 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">5. Liability & Compliance</h2>
                    <ul className="list-disc pl-6 space-y-2">
                      <li>{companyName} holds a valid Upper Tier Waste Carrier Licence ({carrierLicence}) and £5m public liability insurance.</li>
                      <li>{companyName} will provide all legally required documentation and ensure waste is disposed of at permitted facilities.</li>
                      <li>The client remains responsible for accurate waste classification.</li>
                    </ul>
                  </div>

                  {/* Section 6 */}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-3">6. Service Guarantee</h2>
                    <ul className="list-disc pl-6 space-y-2">
                      <li>{companyName} guarantees a 2-hour collection window with 24 hours' notice.</li>
                      <li>If we miss a scheduled collection without 24 hours' notice, the next collection is free.</li>
                    </ul>
                  </div>

                  {/* Signatures */}
                  <div className="mt-12 pt-8 border-t">
                    <div className="grid md:grid-cols-2 gap-8">
                      <div>
                        <p className="font-semibold text-gray-900 mb-4">Accepted by:</p>
                        <p className="mb-2">Signature: _________________</p>
                        <p className="mb-2">Date: ________</p>
                        <p className="mb-2">Name: _________________</p>
                        <p>Position: ________</p>
                      </div>

                      <div>
                        <p className="font-semibold text-gray-900 mb-4">For and on behalf of {companyName}:</p>
                        <p className="mb-2">Signature: <span className="italic font-semibold">{contactName}</span></p>
                        <p className="mb-2">Date: {new Date().toLocaleDateString()}</p>
                        <p>{contactName}, {contactPosition}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>

            <div className="sticky bottom-0 bg-gray-50 border-t px-6 py-4 flex justify-end gap-3 rounded-b-lg">
              <button
                onClick={() => setShowPreview(false)}
                className="px-6 py-2 border border-gray-300 rounded hover:bg-gray-100 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowPreview(false);
                  handleSave();
                }}
                disabled={saving}
                className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
              >
                Save Draft
              </button>
              <button
                onClick={() => {
                  setShowPreview(false);
                  handleSendToClient();
                }}
                disabled={saving}
                className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded font-semibold transition-colors disabled:opacity-50"
              >
                Send to Client
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
