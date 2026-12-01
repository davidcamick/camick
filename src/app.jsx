import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ProfileProvider } from './cinema/ProfileContext';
import CinemaApp from './cinema/CinemaApp';

export default function App() {
  return <BrowserRouter><ProfileProvider><CinemaApp /></ProfileProvider></BrowserRouter>;
}
