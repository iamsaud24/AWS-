/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  EstimateSubmission,
  ReviewEntry,
  ServiceName,
  WheelFinishId,
  WorkEntry,
} from './types';
import { AlloyWheelCanvas } from './components/AlloyWheelCanvas';
import { Navbar, FloatingFinishDock } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { OurWorkSection } from './components/OurWorkSection';
import { CustomerReviewsSection } from './components/CustomerReviewsSection';
import { ContactSection } from './components/ContactSection';
import {
  checkOwnerSession,
  createEstimateSubmissionOnServer,
  createReviewEntry,
  createWorkEntry,
  deleteEstimateSubmission,
  deleteReviewEntry,
  deleteWorkEntry,
  exportAllDataToJson,
  importBackupToServer,
  loadEstimateSubmissions,
  loadReviewEntries,
  loadWorkEntries,
  loginOwner,
  logoutOwner,
  parseImportedJson,
  resetOwnerPassword,
  toggleEstimateStatusOnServer,
  toggleReviewVerifiedOnServer,
} from './utils/storage';

export default function App() {
  const [activeFinish, setActiveFinish] = useState<WheelFinishId>('champagne-gold');
  const [selectedService, setSelectedService] = useState<ServiceName>('CNC Diamond Cut');
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [reviewEntries, setReviewEntries] = useState<ReviewEntry[]>([]);
  const [estimateSubmissions, setEstimateSubmissions] = useState<EstimateSubmission[]>([]);
  const [isOwnerMode, setIsOwnerMode] = useState<boolean>(false);
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [ourWorkUploadTrigger, setOurWorkUploadTrigger] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    loadWorkEntries().then((items) => {
      if (mounted) setWorkEntries(items);
    });
    loadReviewEntries().then((items) => {
      if (mounted) setReviewEntries(items);
    });
    checkOwnerSession().then(async (authenticated) => {
      if (!mounted) return;
      setIsOwnerMode(authenticated);
      if (authenticated) {
        const estimates = await loadEstimateSubmissions();
        if (mounted) setEstimateSubmissions(estimates);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const scrollToContactSection = () => {
    const contactEl = document.getElementById('contact');
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectServiceFromCard = (service: ServiceName) => {
    setSelectedService(service);
    scrollToContactSection();
  };

  const handleOwnerLogin = async (pin: string) => {
    await loginOwner(pin);
    setIsOwnerMode(true);
    const estimates = await loadEstimateSubmissions();
    setEstimateSubmissions(estimates);
  };

  const handleOwnerLogout = async () => {
    try {
      await logoutOwner();
    } finally {
      setIsOwnerMode(false);
      setEstimateSubmissions([]);
    }
  };

  const handleResetOwnerPassword = async (currentPassword: string, newPassword: string) => {
    await resetOwnerPassword(currentPassword, newPassword);
    setIsOwnerMode(true);
    const estimates = await loadEstimateSubmissions();
    setEstimateSubmissions(estimates);
  };

  const handleAddWorkEntry = async (entry: WorkEntry) => {
    const saved = await createWorkEntry(entry);
    setWorkEntries((prev) => [saved, ...prev]);
  };

  const handleDeleteWorkEntry = async (id: string) => {
    await deleteWorkEntry(id);
    setWorkEntries((prev) => prev.filter((w) => w.id !== id));
  };

  const handleAddReviewEntry = async (review: ReviewEntry) => {
    const saved = await createReviewEntry(review);
    setReviewEntries((prev) => [saved, ...prev]);
  };

  const handleToggleVerifyReview = async (id: string, forceState?: boolean) => {
    const updated = await toggleReviewVerifiedOnServer(id, forceState);
    setReviewEntries((prev) => prev.map((r) => (r.id === id ? updated : r)));
  };

  const handleDeleteReviewEntry = async (id: string) => {
    await deleteReviewEntry(id);
    setReviewEntries((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAddEstimateSubmission = async (submission: EstimateSubmission) => {
    const saved = await createEstimateSubmissionOnServer(submission);
    if (isOwnerMode) {
      setEstimateSubmissions((prev) => [saved, ...prev]);
    }
  };

  const handleToggleEstimateSubmissionStatus = async (id: string) => {
    const updated = await toggleEstimateStatusOnServer(id);
    setEstimateSubmissions((prev) => prev.map((e) => (e.id === id ? updated : e)));
  };

  const handleDeleteEstimateSubmission = async (id: string) => {
    await deleteEstimateSubmission(id);
    setEstimateSubmissions((prev) => prev.filter((e) => e.id !== id));
  };

  const handleExportJson = () => {
    const jsonString = exportAllDataToJson(
      workEntries,
      reviewEntries,
      estimateSubmissions
    );
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alloy-wheel-works-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (rawJson: string) => {
    const {
      workEntries: importedWork,
      reviewEntries: importedReviews,
      estimateSubmissions: importedEstimates,
    } = parseImportedJson(rawJson);

    await importBackupToServer({
      workEntries: importedWork,
      reviewEntries: importedReviews,
      estimateSubmissions: importedEstimates,
    });

    const [freshWork, freshReviews, freshEstimates] = await Promise.all([
      loadWorkEntries(),
      loadReviewEntries(),
      loadEstimateSubmissions(),
    ]);
    setWorkEntries(freshWork);
    setReviewEntries(freshReviews);
    setEstimateSubmissions(freshEstimates);
  };

  return (
    <div className="min-h-screen studio-cyclorama-bg text-[#27272A] relative selection:bg-[#09090B] selection:text-white">
      {/* Fixed 3D Alloy Wheel Canvas Running Behind Entire Page */}
      <AlloyWheelCanvas
        activeFinish={activeFinish}
        customGlbUrl={customGlbUrl}
      />

      {/* Top Navigation Bar */}
      <Navbar onQuoteClick={scrollToContactSection} />

      {/* Main Scrollytelling Content */}
      <main className="relative z-10">
        <HeroSection
          activeFinish={activeFinish}
          onSelectFinish={setActiveFinish}
          onGetQuoteClick={scrollToContactSection}
        />

        <ServicesSection onSelectService={handleSelectServiceFromCard} />

        <OurWorkSection
          entries={workEntries}
          onAddEntry={handleAddWorkEntry}
          onDeleteEntry={handleDeleteWorkEntry}
          isOwnerMode={isOwnerMode}
          externalOpenUploadTrigger={ourWorkUploadTrigger}
        />

        <CustomerReviewsSection
          reviews={reviewEntries}
          onAddReview={handleAddReviewEntry}
          onDeleteReview={handleDeleteReviewEntry}
          onToggleVerifyReview={handleToggleVerifyReview}
          isOwnerMode={isOwnerMode}
        />

        <ContactSection
          selectedService={selectedService}
          onSelectServiceChange={setSelectedService}
          isOwnerMode={isOwnerMode}
          onOwnerLogin={handleOwnerLogin}
          onOwnerLogout={handleOwnerLogout}
          onResetOwnerPassword={handleResetOwnerPassword}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          customGlbName={customGlbName}
          onUploadCustomGlb={(url, name) => {
            setCustomGlbUrl(url);
            setCustomGlbName(name);
          }}
          estimateSubmissions={estimateSubmissions}
          onAddEstimateSubmission={handleAddEstimateSubmission}
          onToggleEstimateStatus={handleToggleEstimateSubmissionStatus}
          onDeleteEstimateSubmission={handleDeleteEstimateSubmission}
          reviews={reviewEntries}
          onToggleVerifyReview={handleToggleVerifyReview}
          onDeleteReview={handleDeleteReviewEntry}
          onTriggerOurWorkUpload={() => setOurWorkUploadTrigger((c) => c + 1)}
        />
      </main>

      {/* Minimal Collapsible Floating Finish Pill / Dock */}
      <FloatingFinishDock
        activeFinish={activeFinish}
        onSelectFinish={setActiveFinish}
      />
    </div>
  );
}
