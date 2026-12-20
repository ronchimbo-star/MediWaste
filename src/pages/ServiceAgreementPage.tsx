import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useSiteSettings } from '../hooks/useSiteSettings';
import { CheckCircle, XCircle, Download, Printer, Mail, Phone, HelpCircle, ShieldAlert } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SEO from '../components/SEO';
import CustomAgreementRenderer, { parseCustomContent } from '../components/admin/CustomAgreementRenderer';

interface WasteItem {
  description: string;
  frequency: string;
}

interface ServiceAgreement {
  id: string;
  agreement_number: string;
  client_name: string;
  client_address: string;
  collection_address: string | null;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  waste_types: string[];
  waste_items: WasteItem[] | null;
  collection_frequency: string;
  containers: string;
  initial_term_months: number;
  payment_terms_days: number;
  bin_rental: boolean;
  start_date: string;
  end_date: string;
  effective_date: string | null;
  current_version: number;
  annual_value: number;
  status: string;
  accepted_at: string | null;
  accepted_by_name: string | null;
  accepted_by_position: string | null;
  accepted_by_date: string | null;
  declined_at: string | null;
  decline_reason: string | null;
  created_at: string;
  override_company_name: string | null;
  override_company_address: string | null;
  override_company_number: string | null;
  override_carrier_licence: string | null;
  override_contact_name: string | null;
  override_contact_email: string | null;
  override_contact_phone: string | null;
  override_contact_position: string | null;
  use_custom_content: boolean;
  custom_content: unknown;
  under_review: boolean;
}

export default function ServiceAgreementPage() {
  const { token } = useParams<{ token: string }>();
  const { settings } = useSiteSettings();
  const [agreement, setAgreement] = useState<ServiceAgreement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [acceptForm, setAcceptForm] = useState({
    name: '',
    position: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [customContent, setCustomContent] = useState<ReturnType<typeof parseCustomContent>>(null);

  const companyName = agreement?.override_company_name || settings?.company_legal_name || 'MediWaste LTD';
  const companyAddress = agreement?.override_company_address || settings?.company_registered_address || 'Unit 2 Capital Industrial Estate, Crabtree Manorway South, Belvedere, Kent, DA17 6BJ';
  const companyNumber = agreement?.override_company_number || settings?.company_number || '15821509';
  const carrierLicence = agreement?.override_carrier_licence || settings?.waste_carrier_licence || 'CBDU542939';
  const contactName = agreement?.override_contact_name || settings?.company_contact_name || 'Sarah Benson';
  const contactEmail = agreement?.override_contact_email || settings?.company_contact_email || 'sarah.benson@mediwaste.co.uk';
  const contactPhone = agreement?.override_contact_phone || settings?.company_contact_phone || '01322 879 713';
  const contactPosition = agreement?.override_contact_position || settings?.company_contact_position || 'Key Account Manager';

  useEffect(() => {
    if (token) {
      fetchAgreement();
    }
  }, [token]);

  const fetchAgreement = async () => {
    try {
      const { data, error } = await supabase
        .from('service_agreements')
        .select('*')
        .eq('secure_token', token)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        setError('Service agreement not found');
      } else {
        setAgreement(data);
        setCustomContent(data.use_custom_content ? parseCustomContent(data.custom_content) : null);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!acceptForm.name.trim() || !acceptForm.position.trim() || !acceptForm.date) {
      setError('Please enter your name, position, and date');
      return;
    }

    setActionLoading(true);
    setError('');

    try {
      const { error } = await supabase
        .from('service_agreements')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          accepted_by_name: acceptForm.name,
          accepted_by_position: acceptForm.position,
          accepted_by_date: acceptForm.date
        })
        .eq('id', agreement?.id);

      if (error) throw error;

      await fetchAgreement();
      setAcceptForm({ name: '', position: '', date: new Date().toISOString().split('T')[0] });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDecline = async () => {
    if (!declineReason.trim()) {
      setError('Please provide a reason for declining');
      return;
    }

    setActionLoading(true);
    setError('');

    try {
      const { error } = await supabase
        .from('service_agreements')
        .update({
          status: 'declined',
          declined_at: new Date().toISOString(),
          decline_reason: declineReason
        })
        .eq('id', agreement?.id);

      if (error) throw error;

      await fetchAgreement();
      setShowDeclineModal(false);
      setDeclineReason('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    window.print();
  };

  if (loading) {
    return (
      <>
        <SEO
          title="Service Agreement - MediWaste"
          description="View your MediWaste service agreement"
          canonical="https://mediwaste.co.uk/service-agreement"
          noindex={true}
        />
        <Header />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading agreement...</p>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  if (error || !agreement) {
    return (
      <>
        <SEO
          title="Service Agreement Not Found - MediWaste"
          description="Service agreement not found"
          canonical="https://mediwaste.co.uk/service-agreement"
          noindex={true}
        />
        <Header />
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <XCircle className="w-16 h-16 text-red-600 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Agreement Not Found</h1>
            <p className="text-gray-600">{error || 'The service agreement you are looking for could not be found.'}</p>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  const isAccepted = agreement.status === 'accepted';
  const isDeclined = agreement.status === 'declined';
  const canTakeAction = agreement.status === 'sent';

  if (agreement.under_review) {
    return (
      <>
        <SEO
          title="Service Agreement Under Review - MediWaste"
          description="This service agreement is currently under review"
          canonical={`https://mediwaste.co.uk/service-agreement/${token}`}
          noindex={true}
        />
        <Header />
        <div className="min-h-[60vh] bg-gray-50 flex items-center justify-center py-16">
          <div className="bg-white rounded-lg shadow-sm border border-amber-200 max-w-lg w-full mx-4 p-10 text-center">
            <ShieldAlert className="w-14 h-14 text-amber-500 mx-auto mb-5" />
            <h1 className="text-2xl font-bold text-gray-900 mb-3">Agreement Under Review</h1>
            <p className="text-gray-600 leading-relaxed mb-8">
              This service agreement is currently being reviewed by our team and is not
              available at the moment. Please contact your account manager to discuss
              the next steps before proceeding.
            </p>
            <div className="bg-gray-50 rounded-lg p-6 text-left">
              <p className="font-semibold text-gray-900 mb-3">Your account manager</p>
              <p className="flex items-center gap-2 text-gray-700 mb-2">
                <Mail className="w-4 h-4 text-red-600" />
                <a href={`mailto:${contactEmail}`} className="text-red-600 hover:underline">{contactEmail}</a>
              </p>
              <p className="flex items-center gap-2 text-gray-700">
                <Phone className="w-4 h-4 text-red-600" />
                <a href={`tel:${contactPhone.replace(/\s/g, '')}`} className="text-red-600 hover:underline">{contactPhone}</a>
              </p>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <SEO
        title={`Service Agreement #${agreement.agreement_number} - MediWaste`}
        description={`Service agreement for ${agreement.client_name}`}
        canonical={`https://mediwaste.co.uk/service-agreement/${token}`}
        noindex={true}
      />
      <div className="print:hidden">
        <Header />
      </div>

      <div className="min-h-screen bg-gray-50 py-12">
        <div className="container mx-auto px-4 max-w-5xl">
          {/* Status Banner */}
          {isAccepted && (
            <div className="mb-8 bg-green-50 border-l-4 border-green-500 p-4 rounded">
              <div className="flex items-center">
                <CheckCircle className="w-6 h-6 text-green-500 mr-3" />
                <div>
                  <p className="font-semibold text-green-900">Agreement Accepted</p>
                  <p className="text-sm text-green-700">
                    Accepted by {agreement.accepted_by_name} on {new Date(agreement.accepted_at!).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {isDeclined && (
            <div className="mb-8 bg-red-50 border-l-4 border-red-500 p-4 rounded">
              <div className="flex items-center">
                <XCircle className="w-6 h-6 text-red-500 mr-3" />
                <div>
                  <p className="font-semibold text-red-900">Agreement Declined</p>
                  <p className="text-sm text-red-700">
                    Declined on {new Date(agreement.declined_at!).toLocaleDateString()}
                  </p>
                  {agreement.decline_reason && (
                    <p className="text-sm text-red-600 mt-1">Reason: {agreement.decline_reason}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons - Print Version Hidden */}
          <div className="mb-6 flex gap-4 print:hidden">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
            >
              <Printer className="w-5 h-5" />
              Print
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded hover:bg-gray-50 transition-colors"
            >
              <Download className="w-5 h-5" />
              Download
            </button>
          </div>

          {/* Agreement Document */}
          <div className="bg-white rounded-lg shadow-sm p-8 md:p-12 mb-8">
            {/* Header */}
            <div className="flex justify-between items-start mb-8 pb-8 border-b">
              <div>
                <img
                  src="/new-mediwaste-logoV1.svg"
                  alt={companyName}
                  className="h-12 mb-4"
                />
                <p className="text-sm text-gray-600">Agreement No: {agreement.agreement_number}</p>
                <p className="text-sm text-gray-600">Date: {agreement.effective_date ? new Date(agreement.effective_date).toLocaleDateString() : new Date(agreement.created_at).toLocaleDateString()}</p>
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
                  <p className="font-medium">{agreement.client_name}</p>
                  <p>{agreement.client_address}</p>
                  <p>Contact: {agreement.contact_name} – {agreement.contact_email} / {agreement.contact_phone}</p>
                </div>
              </div>

              {/* Custom AI-generated sections (replace standard sections 1-6) */}
              {customContent ? (
                <CustomAgreementRenderer content={customContent} />
              ) : (
              <>
              {/* Section 1 */}
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-3">1. Services Provided</h2>
                <p className="mb-2">{companyName} agrees to provide the following waste collection and disposal services:</p>

                {agreement.collection_address && (
                  <div className="mb-4 p-3 bg-gray-50 rounded border border-gray-200">
                    <p className="font-semibold text-gray-900">Collection Address:</p>
                    <p className="text-gray-700">{agreement.collection_address}</p>
                  </div>
                )}

                {agreement.waste_items && agreement.waste_items.length > 0 ? (
                  <div className="mb-4">
                    <p className="font-semibold mb-2">Waste Collection Items:</p>
                    <ul className="list-disc pl-6 space-y-1">
                      {agreement.waste_items.map((item, index) => (
                        <li key={index}>
                          <span className="font-medium">{item.description}</span> - <span className="text-gray-600">{item.frequency}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <ul className="list-disc pl-6 space-y-2">
                    <li>
                      <span className="font-semibold">Waste types:</span>{' '}
                      {agreement.waste_types.length > 0 ? agreement.waste_types.join(', ') : 'As specified'}
                    </li>
                    <li>
                      <span className="font-semibold">Collection frequency:</span> {agreement.collection_frequency}
                    </li>
                  </ul>
                )}

                <ul className="list-disc pl-6 space-y-2 mt-2">
                  <li>
                    <span className="font-semibold">Containers:</span> {agreement.containers}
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
                    <span className="font-semibold">Initial term:</span> {agreement.initial_term_months} months from the first collection date (if scheduled service). For Flexi/on-demand plans, the agreement is valid for {agreement.initial_term_months} months from the date of invoice.
                  </li>
                  <li>
                    <span className="font-semibold">Cancellation:</span> 30 days' written notice. Unused prepaid collections will be refunded pro-rata, minus a £25 admin fee.
                  </li>
                  {agreement.bin_rental && (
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
                  <li>Invoices are due within {agreement.payment_terms_days} days of issue.</li>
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
              </>
              )}

              {/* Signatures */}
              <div className="mt-12 pt-8 border-t">
                <div className="grid md:grid-cols-2 gap-8">
                  <div>
                    <p className="font-semibold text-gray-900 mb-4">Accepted by:</p>
                    {isAccepted ? (
                      <>
                        <p className="mb-2">Signature: <span className="italic font-semibold">{agreement.accepted_by_name}</span></p>
                        <p className="mb-2">Date: {agreement.accepted_by_date ? new Date(agreement.accepted_by_date).toLocaleDateString() : new Date(agreement.accepted_at!).toLocaleDateString()}</p>
                        <p className="mb-2">Name: {agreement.accepted_by_name}</p>
                        <p>Position: {agreement.accepted_by_position}</p>
                      </>
                    ) : (
                      <>
                        <p className="mb-2">Signature: _________________</p>
                        <p className="mb-2">Date: ________</p>
                        <p className="mb-2">Name: _________________</p>
                        <p>Position: ________</p>
                      </>
                    )}
                  </div>

                  <div>
                    <p className="font-semibold text-gray-900 mb-4">For and on behalf of {companyName}:</p>
                    <p className="mb-2">Signature: <span className="italic font-semibold">{contactName}</span></p>
                    <p className="mb-2">Date: {agreement.effective_date ? new Date(agreement.effective_date).toLocaleDateString() : new Date(agreement.created_at).toLocaleDateString()}</p>
                    <p>{contactName}, {contactPosition}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Accept/Decline Section */}
          {canTakeAction && (
            <div className="bg-white rounded-lg shadow-sm p-8 mb-8 print:hidden">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Agreement Action Required</h2>

              {error && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded text-red-700">
                  {error}
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-8">
                {/* Accept Section */}
                <div className="border border-green-200 rounded-lg p-6 bg-green-50">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                    Accept Agreement
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <label htmlFor="accept-name" className="block text-sm font-medium text-gray-700 mb-2">
                        Your Full Name *
                      </label>
                      <input
                        id="accept-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        value={acceptForm.name}
                        onChange={(e) => setAcceptForm({ ...acceptForm, name: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        placeholder="e.g., John Smith"
                      />
                    </div>

                    <div>
                      <label htmlFor="accept-date" className="block text-sm font-medium text-gray-700 mb-2">
                        Date *
                      </label>
                      <input
                        id="accept-date"
                        name="date"
                        type="date"
                        autoComplete="off"
                        value={acceptForm.date}
                        onChange={(e) => setAcceptForm({ ...acceptForm, date: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label htmlFor="accept-position" className="block text-sm font-medium text-gray-700 mb-2">
                        Your Position *
                      </label>
                      <input
                        id="accept-position"
                        name="position"
                        type="text"
                        autoComplete="organization-title"
                        value={acceptForm.position}
                        onChange={(e) => setAcceptForm({ ...acceptForm, position: e.target.value })}
                        className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        placeholder="e.g., Practice Manager"
                      />
                    </div>

                    <button
                      onClick={handleAccept}
                      disabled={actionLoading}
                      className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-semibold transition-colors disabled:opacity-50"
                    >
                      {actionLoading ? 'Processing...' : 'Accept Agreement'}
                    </button>
                  </div>
                </div>

                {/* Decline Section */}
                <div className="border border-red-200 rounded-lg p-6 bg-red-50">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <XCircle className="w-6 h-6 text-red-600" />
                    Decline Agreement
                  </h3>

                  <p className="text-gray-700 mb-4">
                    If you have concerns or need to decline this agreement, please let us know.
                  </p>

                  <button
                    onClick={() => setShowDeclineModal(true)}
                    className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-semibold transition-colors"
                  >
                    Decline Agreement
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* FAQ Section */}
          <div className="bg-white rounded-lg shadow-sm p-8 mb-8 print:hidden">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>

            <div className="space-y-6">
              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-red-600" />
                  What happens after I accept the agreement?
                </h3>
                <p className="text-gray-700 pl-7">
                  Once you accept, our team will be notified immediately and will begin arranging your first collection. You'll receive a confirmation email with your collection schedule and access to your online compliance dashboard.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-red-600" />
                  Can I modify the agreement terms?
                </h3>
                <p className="text-gray-700 pl-7">
                  If you need to discuss any changes to the agreement terms, please contact us before accepting. We're happy to work with you to ensure the agreement meets your needs.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-red-600" />
                  How do I cancel the service?
                </h3>
                <p className="text-gray-700 pl-7">
                  You can cancel with 30 days' written notice at any time after the initial term. Simply email us at {contactEmail} with your cancellation request.
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-red-600" />
                  What documentation will I receive?
                </h3>
                <p className="text-gray-700 pl-7">
                  You'll receive full hazardous waste consignment notes, waste transfer notes for every collection, and access to our online compliance dashboard where you can view and download all documentation at any time.
                </p>
              </div>
            </div>
          </div>

          {/* Need Help Section */}
          <div className="bg-red-50 border-l-4 border-red-600 rounded-lg p-6 print:hidden">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Need Help?</h2>
            <p className="text-gray-700 mb-4">
              If you have any questions about this service agreement, our team is here to help.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-red-600" />
                <a href={`mailto:${contactEmail}`} className="text-red-600 hover:text-red-700 font-medium">
                  {contactEmail}
                </a>
              </div>

              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-red-600" />
                <a href={`tel:${contactPhone.replace(/\s/g, '')}`} className="text-red-600 hover:text-red-700 font-medium">
                  {contactPhone}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Decline Modal */}
      {showDeclineModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Decline Service Agreement</h3>

            <div className="mb-4">
              <label htmlFor="decline-reason" className="block text-sm font-medium text-gray-700 mb-2">
                Please tell us why you're declining (optional)
              </label>
              <textarea
                id="decline-reason"
                name="decline_reason"
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent"
                placeholder="e.g., Terms not suitable, found alternative provider, etc."
              />
            </div>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeclineModal(false);
                  setDeclineReason('');
                  setError('');
                }}
                className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                onClick={handleDecline}
                disabled={actionLoading}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-semibold transition-colors disabled:opacity-50"
              >
                {actionLoading ? 'Processing...' : 'Confirm Decline'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
