import React from 'react';
import { sessionPhotos } from '../lib/workoutPhotos.js';

// The dark workout card. Its photo comes from the words in the title; a title with two muscles shows both.
export function SessionCard({ title, resting, className = '', children }) {
  const [first, second] = sessionPhotos(title);
  const pair = !resting && second;
  return (
    <section className={'next-session photo-' + first + (resting ? ' rest-day' : '') + (pair ? ' photo-pair' : '') + className}>
      {pair && <i className={'second-photo photo-' + second} aria-hidden="true" />}
      {children}
    </section>
  );
}
