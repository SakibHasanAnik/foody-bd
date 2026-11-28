import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import FoodyBot from './FoodyBot.jsx'
import { AdminDashboard, AdminLogin, PrivateRoute } from './Admin.jsx'
import { api } from './api.js'

const IMG = '/assets/img'

const testimonials = [
  { name: 'Tanvir Ahmed', role: 'Banker, Sonadanga', text: 'Came here with my office team for lunch and ordered the chui jhal mutton. Proper Khulna taste, the jhal hits slowly and the meat was soft. We are coming back next month for sure.', image: `${IMG}/testimonials/testimonials-1.jpg` },
  { name: 'Nusrat Jahan', role: 'Student, Khulna University', text: 'Good food at a price students can actually pay. The fuchka and chingri bora are my favourites. The place is clean and the staff never rush you, so we end up sitting for hours.', image: `${IMG}/testimonials/testimonials-2.jpg` },
  { name: 'Rafiqul Islam', role: 'Shop Owner, New Market', text: 'My shop is two minutes away so I eat here a lot. The galda chingri malaikari tastes like home cooking, not hotel food. Booking a table on the phone is easy too.', image: `${IMG}/testimonials/testimonials-3.jpg` },
  { name: 'Farzana Akter', role: 'Teacher, Boyra', text: 'We celebrated my mother\'s birthday here with twelve people. They set up the table before we arrived and the ilish bhapa was perfect. Everyone in the family was happy.', image: `${IMG}/testimonials/testimonials-4.jpg` },
]

const gallery = [
  `${IMG}/gallery/gallery-1.jpg`, `${IMG}/gallery/gallery-2.jpg`, `${IMG}/gallery/gallery-3.jpg`,
  `${IMG}/gallery/gallery-4.jpg`, `${IMG}/gallery/gallery-5.jpg`, `${IMG}/gallery/gallery-6.jpg`,
  `${IMG}/gallery/gallery-7.jpg`, `${IMG}/gallery/gallery-8.jpg`,
]

function Icon({ children, size = 22, className = '' }) {
  return <span className={`icon ${className}`} style={{ fontSize: size }} aria-hidden="true">{children}</span>
}

function SectionTitle({ eyebrow, title }) {
  return <div className="section-title"><p>{eyebrow}</p><h2>{title}</h2></div>
}

function PublicSite({ onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuData, setMenuData] = useState({ Starters: [], Breakfast: [], Lunch: [], Dinner: [] })
  const [activeMenu, setActiveMenu] = useState('Starters')
  const [testimonial, setTestimonial] = useState(0)
  const [galleryOpen, setGalleryOpen] = useState(null)
  const [bookingSent, setBookingSent] = useState(false)
  const [contactSent, setContactSent] = useState(false)
  const [showTop, setShowTop] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const bookingFormRef = useRef(null)

  useEffect(() => {
    api.getMenu().then((items) => {
      const grouped = items.reduce((acc, item) => {
        ;(acc[item.category] ||= []).push(item)
        return acc
      }, {})
      const next = Object.keys(grouped).length ? grouped : { Starters: [], Breakfast: [], Lunch: [], Dinner: [] }
      setMenuData(next)
      if (!next[activeMenu]) setActiveMenu(Object.keys(next)[0] || 'Starters')
    }).catch((error) => console.error(error))
  }, [])

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 500)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const id = setInterval(() => setTestimonial((i) => (i + 1) % testimonials.length), 5000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    document.body.style.overflow = galleryOpen !== null || videoOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [galleryOpen, videoOpen])

  const currentTestimonial = testimonials[testimonial]
  const menuItems = useMemo(() => menuData[activeMenu] || [], [menuData, activeMenu])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    setMobileOpen(false)
  }

  // Called by Foody Bot's "Book a table" button: pre-fill the reservation form
  const prefillBooking = (people, note) => {
    const form = bookingFormRef.current
    if (!form) return
    form.elements.people.value = Math.min(30, people)
    form.elements.message.value = note
    setBookingSent(false)
    scrollTo('booking')
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), 600)
  }

  const submitBooking = (e) => {
    e.preventDefault()
    const formEl = e.currentTarget
    const form = new FormData(formEl)
    api.createReservation({
      name: form.get('name'), email: form.get('email'), phone: form.get('phone'), date: form.get('date'), time: form.get('time'), people: form.get('people'), message: form.get('message'),
    }).then(() => { formEl.reset(); setBookingSent(true) }).catch((error) => alert(error.message))
  }

  const submitContact = (e) => {
    e.preventDefault()
    const formEl = e.currentTarget
    const form = new FormData(formEl)
    api.createContact({ name: form.get('name'), email: form.get('email'), subject: form.get('subject'), message: form.get('message') })
      .then(() => { formEl.reset(); setContactSent(true) }).catch((error) => alert(error.message))
  }

  return <div className="site">
    <header className="header"><div className="container nav-wrap">
      <button className="brand" onClick={() => scrollTo('home')}>Foody BD<span>.</span></button>
      <nav className={`nav ${mobileOpen ? 'open' : ''}`}>
        {['home', 'about', 'menu', 'gallery'].map((item) => <button key={item} onClick={() => scrollTo(item)}>{item === 'home' ? 'Home' : item[0].toUpperCase() + item.slice(1)}</button>)}
        <button onClick={() => scrollTo('contact')}>Contact</button>
      </nav>
      <button className="btn primary nav-cta" onClick={() => scrollTo('booking')}>Book a Table</button>
      <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle menu"><Icon size={27}>{mobileOpen ? '×' : '☰'}</Icon></button>
    </div></header>

    <main>
      <section id="home" className="hero"><div className="container hero-grid"><div className="hero-copy"><h1>The Real Taste<br />of Khulna</h1><div className="hero-actions"><button className="btn primary" onClick={() => scrollTo('booking')}>Book a Table</button><button className="video-btn" onClick={() => setVideoOpen(true)}><span className="play">▶</span> Watch Video</button></div></div><div className="hero-image-wrap"><div className="hero-ring" /><img className="hero-image" src={`${IMG}/hero-img.png`} alt="Healthy dish" /></div></div></section>

      <section id="about" className="section about"><div className="container"><SectionTitle eyebrow="ABOUT US" title="Learn More About Us" /><div className="about-grid"><div className="about-photo"><img src={`${IMG}/about.jpg`} alt="Foody BD restaurant interior" /><div className="booking-card"><span>Book a Table</span><strong>+8801715-480607</strong></div></div><div className="about-copy"><p>Foody BD started with a simple idea: people in Khulna should be able to eat the food they grew up with in a clean, comfortable place, without paying hotel prices. We are right in New Market, so whether you are out shopping, coming from work or meeting family, we are easy to find.</p><ul className="checks"><li>Prawns, crab and river fish come from the local markets around Khulna, bought fresh every morning.</li><li>Our chui jhal dishes are cooked the old way, slowly, with real chui jhal stems from Bagerhat and Satkhira.</li><li>Everything is made in our own kitchen, from the spice mixes to the mishti doi. We do not use ready-made masala or frozen curry bases, and you can taste the difference.</li></ul><p>We take family bookings, office lunches and small birthday parties. Give us a call and we will have your table ready when you arrive.</p><div className="about-video" onClick={() => setVideoOpen(true)}><img src={`${IMG}/about-2.jpg`} alt="Restaurant video preview" /><span className="play large">▶</span></div></div></div></div></section>

      <section className="why section-soft"><div className="container"><div className="why-grid"><div className="why-main"><p className="small-label">WHY CHOOSE FOODY BD</p><h2>Why Choose Foody BD</h2><p>We cook the way Khulna families cook at home, with fresh fish, proper spices and no shortcuts. Good food, fair prices and a table where you can sit and talk for as long as you like.</p><button className="btn light" onClick={() => scrollTo('contact')}>Learn More <span>→</span></button></div>{[['◈', 'Fresh From Local Markets', 'Prawns, crab and fish from around Khulna, bought every morning, never frozen.'], ['✦', 'Cooks Who Know Khulna Food', 'Our kitchen team has been cooking chui jhal and malaikari for years.'], ['⌁', 'Fair Prices', 'Family-size portions at prices that make sense for an everyday meal.']].map(([icon, title, text]) => <div className="why-card" key={title}><div className="why-icon">{icon}</div><h3>{title}</h3><p>{text}</p></div>)}</div></div></section>


      <section id="menu" className="section menu-section"><div className="container"><SectionTitle eyebrow="OUR MENU" title="Check Our Yummy Menu" /><div className="menu-tabs">{Object.keys(menuData).map((name) => <button className={activeMenu === name ? 'active' : ''} key={name} onClick={() => setActiveMenu(name)}>{name}</button>)}</div><div className="menu-heading"><span>MENU</span><h3>{activeMenu}</h3></div><div className="menu-grid">{menuItems.map((item) => <article className="menu-item" key={item._id}><img src={`${IMG}/menu/${item.file}`} alt={item.name} /><h4>{item.name}</h4><p>{item.desc}</p><strong>৳{item.price}</strong></article>)}</div></div></section>

      <section className="section testimonials section-soft"><div className="container"><SectionTitle eyebrow="TESTIMONIALS" title="What Are They Saying About Us" /><div className="testimonial-wrap"><button className="slider-arrow" onClick={() => setTestimonial((testimonial - 1 + testimonials.length) % testimonials.length)}>‹</button><div className="testimonial"><div className="quote">“</div><p>{currentTestimonial.text}</p><div className="testimonial-person"><img src={currentTestimonial.image} alt={currentTestimonial.name} /><div><h3>{currentTestimonial.name}</h3><span>{currentTestimonial.role}</span><div className="stars">★★★★★</div></div></div></div><button className="slider-arrow" onClick={() => setTestimonial((testimonial + 1) % testimonials.length)}>›</button></div><div className="dots">{testimonials.map((_, i) => <button key={i} className={i === testimonial ? 'active' : ''} onClick={() => setTestimonial(i)} aria-label={`Testimonial ${i + 1}`} />)}</div></div></section>


      <section id="booking" className="booking section-soft"><div className="container"><SectionTitle eyebrow="BOOK A TABLE" title="Book Your Stay With Us" /><div className="booking-grid"><div className="booking-image"><img src={`${IMG}/reservation.jpg`} alt="Restaurant table" /></div><form className="form" ref={bookingFormRef} onSubmit={submitBooking}><div className="form-grid"><input required name="name" placeholder="Your Name" /><input required name="email" type="email" placeholder="Your Email" /><input required name="phone" type="tel" placeholder="Your Phone" /><input required name="date" type="date" /><input required name="time" type="time" /><input required name="people" type="number" min="1" max="30" placeholder="# of people" /></div><textarea name="message" rows="5" placeholder="Message (optional)" />{bookingSent && <div className="success">Your booking request was sent. We will call back or send an Email to confirm your reservation. Thank you!</div>}<button className="btn primary" type="submit">Book a Table</button></form></div></div></section>

      <section id="gallery" className="section gallery-section"><div className="container"><SectionTitle eyebrow="GALLERY" title="Check Our Gallery" /><div className="gallery-grid">{gallery.map((src, i) => <button className="gallery-item" key={src} onClick={() => setGalleryOpen(i)}><img src={src} alt={`Gallery ${i + 1}`} /><span>+</span></button>)}</div></div></section>

      <section id="contact" className="section contact section-soft"><div className="container"><SectionTitle eyebrow="CONTACT" title="Need Help? Contact Us" /><div className="contact-grid"><div className="contact-info"><div className="contact-row"><div className="contact-icon">⌖</div><div><h4>Address</h4><p>12, Samsur Rahman Road, New Market, Khulna, Bangladesh</p></div></div><div className="contact-row"><div className="contact-icon">☎</div><div><h4>Call Us</h4><p>+8801715-480607</p></div></div><div className="contact-row"><div className="contact-icon">✉</div><div><h4>Email Us</h4><p>sakibhasananik37@gmail.com</p></div></div><div className="contact-row"><div className="contact-icon">◷</div><div><h4>Opening Hours</h4><p>Mon-Sat: 11 AM - 11 PM; Sunday: Closed</p></div></div></div><form className="form contact-form" onSubmit={submitContact}><div className="form-grid two"><input required name="name" placeholder="Your Name" /><input required name="email" type="email" placeholder="Your Email" /></div><input required name="subject" placeholder="Subject" /><textarea required name="message" rows="6" placeholder="Message" />{contactSent && <div className="success">Your message has been sent. Thank you!</div>}<button className="btn primary" type="submit">Send Message</button></form></div></div></section>
    </main>

    <footer className="footer"><div className="container footer-grid"><div><button className="brand footer-brand" onClick={() => scrollTo('home')}>Foody BD<span>.</span></button><p>Delicious food, warm hospitality, and memorable moments.</p></div><div><h4>Address</h4><p>12, Samsur Rahman Road<br />New Market, Khulna, Bangladesh</p></div><div><h4>Contact</h4><p>Phone: +8801715-480607<br />Email: sakibhasananik37@gmail.com</p></div><div><h4>Follow Us</h4><div className="socials"><a href="https://www.facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook">f</a><a href="https://x.com/" target="_blank" rel="noreferrer" aria-label="X">𝕏</a><a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram">◎</a><a href="https://www.linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn">in</a></div></div></div><div className="copyright">© Copyright <strong>Foody BD</strong> All Rights Reserved</div></footer>

    <FoodyBot imgBase={IMG} onBook={prefillBooking} />
    {showTop && <button className="back-top" onClick={() => scrollTo('home')} aria-label="Back to top">↑</button>}
    {galleryOpen !== null && <div className="modal" onClick={() => setGalleryOpen(null)}><button className="modal-close" onClick={() => setGalleryOpen(null)}>×</button><img src={gallery[galleryOpen]} alt="Gallery enlarged" onClick={(e) => e.stopPropagation()} /><button className="modal-prev" onClick={(e) => { e.stopPropagation(); setGalleryOpen((galleryOpen - 1 + gallery.length) % gallery.length) }}>‹</button><button className="modal-next" onClick={(e) => { e.stopPropagation(); setGalleryOpen((galleryOpen + 1) % gallery.length) }}>›</button></div>}
    {videoOpen && <div className="modal video-modal" onClick={() => setVideoOpen(false)}><button className="modal-close" onClick={() => setVideoOpen(false)}>×</button><div className="video-box" onClick={(e) => e.stopPropagation()}><iframe title="Restaurant video" src="https://www.youtube.com/embed/GlrxcuEDyF8?autoplay=1" allow="autoplay; encrypted-media" allowFullScreen /></div></div>}
  </div>
}

export default function App() {
  const [route, setRoute] = useState(window.location.pathname || '/')

  useEffect(() => {
    const onPopState = () => setRoute(window.location.pathname || '/')
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = (path) => {
    if (window.location.pathname !== path) window.history.pushState({}, '', path)
    setRoute(path)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (route === '/admin/login') return <AdminLogin onLogin={() => navigate('/admin')} onHome={() => navigate('/')} />
  if (route === '/admin' || route === '/admin/') return <PrivateRoute onRedirect={navigate}><AdminDashboard onNavigate={navigate} /></PrivateRoute>
  return <PublicSite onNavigate={navigate} />
}
