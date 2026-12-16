import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WHEEL_FINISHES,
  SHOP_ADDRESS,
  SHOP_MAPS_LINK,
  SHOP_WORKING_HOURS,
  getFinishPreset,
  computeScrollChoreography,
  filterWorkEntries,
  calculateReviewStats,
  validateQuoteForm,
  formatWhatsAppInquiry,
  verifyOwnerPin,
  toggleReviewVerified,
  createEstimateSubmission,
  toggleEstimateStatus,
} from './wheelLogic';
import { ReviewEntry, WorkEntry } from '../types';

test('WHEEL_FINISHES contains all 6 required finish options with Champagne Gold default', () => {
  assert.equal(WHEEL_FINISHES.length, 6);
  const defaultFinish = getFinishPreset('champagne-gold');
  assert.equal(defaultFinish.meshColor, '#C8A24A');
  assert.equal(defaultFinish.lipMetalness, 1.0);
  assert.equal(defaultFinish.lipRoughness, 0.06);
});

test('Workshop address, Google Maps link, and working hours match the Kurla West Mumbai location', () => {
  assert.ok(SHOP_ADDRESS.includes('Kismat Nagar, B-26, CST Road'));
  assert.ok(SHOP_ADDRESS.includes('Kurla West'));
  assert.equal(SHOP_MAPS_LINK, 'https://maps.app.goo.gl/BjnzKDASTYedSVZk7');
  assert.ok(SHOP_WORKING_HOURS.openDays.includes('11:00 AM'));
  assert.ok(SHOP_WORKING_HOURS.closedDay.includes('Friday'));
});

test('computeScrollChoreography positions the 3D wheel accurately across all 5 scroll stages', () => {
  const hero = computeScrollChoreography(0.0, false);
  assert.equal(hero.stage, 'hero');
  assert.ok(hero.positionX > 1.0, 'Hero wheel should be positioned on the right side');

  const services = computeScrollChoreography(0.25, false);
  assert.equal(services.stage, 'services');
  assert.ok(services.positionX < -1.0, 'Services wheel should glide to the left side');
  assert.ok(services.scale > hero.scale, 'Services wheel should zoom slightly toward rim/spokes');

  const work = computeScrollChoreography(0.5, false);
  assert.equal(work.stage, 'work');
  assert.ok(work.scale < 0.8, 'Our Work wheel should scale down to a subtle corner position');

  const reviews = computeScrollChoreography(0.75, false);
  assert.equal(reviews.stage, 'reviews');
  assert.ok(reviews.positionX > 1.0, 'Customer Reviews wheel should return to the right side');

  const contact = computeScrollChoreography(1.0, false);
  assert.equal(contact.stage, 'contact');
  assert.ok(contact.positionX < -1.0 && contact.positionY < -0.2, 'Contact Us wheel should frame cleanly on bottom-left');
  assert.ok(contact.rimLightIntensity > reviews.rimLightIntensity, 'Contact Us should boost dramatic rim lighting');
});

test('filterWorkEntries filters Before & After gallery items by category', () => {
  const sampleEntries: WorkEntry[] = [
    {
      id: '1',
      customerName: 'Arjun Mehta',
      carModelAndWheelSize: 'BMW M340i — 19"',
      category: 'CNC Diamond Cut',
      beforePhotoDataUrl: 'data:image/jpeg;base64,a',
      afterPhotoDataUrl: 'data:image/jpeg;base64,b',
      createdAt: '2026-12-10',
    },
    {
      id: '2',
      customerName: 'Rohan Kapoor',
      carModelAndWheelSize: 'Mercedes C300 — 18"',
      category: 'Dent & Bend',
      beforePhotoDataUrl: 'data:image/jpeg;base64,c',
      afterPhotoDataUrl: 'data:image/jpeg;base64,d',
      createdAt: '2026-12-10',
    },
  ];

  assert.equal(filterWorkEntries(sampleEntries, 'All').length, 2);
  assert.equal(filterWorkEntries(sampleEntries, 'CNC Diamond Cut').length, 1);
  assert.equal(filterWorkEntries(sampleEntries, 'Color Refinish').length, 0);
});

test('calculateReviewStats and toggleReviewVerified handle review ratings and owner verification', () => {
  const emptyStats = calculateReviewStats([]);
  assert.equal(emptyStats.totalCount, 0);
  assert.equal(emptyStats.formattedAverage, '0.0');

  const reviews: ReviewEntry[] = [
    {
      id: 'r1',
      customerName: 'Vikram Singh',
      carOrAlloyModel: 'Audi A6 19" OEM',
      rating: 5,
      reviewText: 'Flawless CNC Diamond Cut finish.',
      createdAt: '2026-12-10',
      verified: false,
    },
    {
      id: 'r2',
      customerName: 'Karan Shah',
      carOrAlloyModel: 'BBS RS 18"',
      rating: 4,
      reviewText: 'Great bend straightening.',
      createdAt: '2026-12-10',
      verified: true,
    },
  ];
  const stats = calculateReviewStats(reviews);
  assert.equal(stats.totalCount, 2);
  assert.equal(stats.averageRating, 4.5);
  assert.equal(stats.formattedAverage, '4.5');

  const verifiedList = toggleReviewVerified(reviews, 'r1', true);
  assert.equal(verifiedList[0].verified, true);
});

test('validateQuoteForm, formatWhatsAppInquiry, and createEstimateSubmission create and update customer estimates', () => {
  const invalid = validateQuoteForm({
    name: '',
    phone: '123',
    carModelWheelSize: '',
    serviceNeeded: 'CNC Diamond Cut',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.phone);

  const validForm = {
    name: 'Kabir Khan',
    phone: '+91 98201 12345',
    carModelWheelSize: 'Porsche Macan 20-inch',
    serviceNeeded: 'CNC Diamond Cut' as const,
    notes: '2 front wheels need diamond cut',
  };
  const valid = validateQuoteForm(validForm);
  assert.equal(valid.valid, true);

  const inquiry = formatWhatsAppInquiry(validForm);
  assert.ok(inquiry.message.includes('Kabir Khan'));
  assert.ok(inquiry.message.includes('Porsche Macan 20-inch'));
  assert.ok(inquiry.message.includes('CNC Diamond Cut'));
  assert.ok(inquiry.whatsappUrl.startsWith('https://wa.me/'));

  const submission = createEstimateSubmission(validForm, '2026-12-10 14:30');
  assert.equal(submission.name, 'Kabir Khan');
  assert.equal(submission.status, 'new');
  const toggled = toggleEstimateStatus([submission], submission.id);
  assert.equal(toggled[0].status, 'reviewed');
});

test('verifyOwnerPin validates shop owner moderation PIN', () => {
  assert.equal(verifyOwnerPin('1234'), true);
  assert.equal(verifyOwnerPin('0000'), false);
});
