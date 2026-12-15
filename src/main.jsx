import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './app';
import './index.css';
import { email, reel } from './data/catalog.mjs'
import { finishBoot } from './studio/boot'

// A UI exception must not leave an empty root after the cover fades.
// Keep this screen independent of the renderer, router and film player.
class PortfolioBoundary extends React.Component {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error){
    finishBoot(true)
    console.error('Portfolio view failed',error)
  }
  render(){
    if(!this.state.failed)return this.props.children
    return <main className="recovery">
      <span className="mono">David Camick</span>
      <h1>The tour stopped.</h1>
      <a className="primary pill" href="?lite=1#football">Browse without 3D</a>
      <a href={reel.href}>Watch the cover reel</a>
      <a href={'mailto:'+email}>{email}</a>
      <button onClick={()=>location.reload()}>Try again</button>
    </main>
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PortfolioBoundary><App /></PortfolioBoundary>
  </React.StrictMode>
);
import './collection.css';
