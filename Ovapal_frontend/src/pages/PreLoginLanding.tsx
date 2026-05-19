
import { Link } from 'react-router-dom';
import { Calendar, Heart, BookOpen, Activity, Coffee, Smile } from 'lucide-react';
import Footer from "@/components/Footer";

const PreLoginLanding = () => {
  const features = [
    {
      icon: Calendar,
      title: 'Period Tracker',
      description: 'Track your cycles with intelligent predictions and insights',
      gradient: 'from-pink-600 to-rose-600',
    },
    {
      icon: Heart,
      title: 'Daily Health Logs',
      description: 'Monitor symptoms, mood, and wellness markers daily',
      gradient: 'from-purple-600 to-pink-600',
    },
    {
      icon: Coffee,
      title: 'Diet & Exercise Plans',
      description: 'Personalized recommendations for your PCOS journey',
      gradient: 'from-blue-600 to-purple-600',
    },
    {
      icon: BookOpen,
      title: 'Mood & Journal Insights',
      description: 'Track emotional patterns and gain valuable insights',
      gradient: 'from-green-600 to-blue-600',
    },
    {
      icon: Activity,
      title: 'AI Chat Assistant',
      description: 'Get support and answers to your PCOS questions 24/7',
      gradient: 'from-orange-600 to-pink-600',
    },
    {
      icon: Smile,
      title: 'Personalized Experience',
      description: 'Tailored recommendations based on your unique patterns',
      gradient: 'from-pink-600 to-purple-600',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-purple-900">
      {/* Hero Section */}
      <section className="relative py-20 px-4 overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <div className="animate-fade-in-up">
            <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-pink-400 via-purple-400 to-pink-400 bg-clip-text text-transparent leading-tight">
              Your Personalized Companion for PCOS Management
            </h1>
          </div>
          
          <div className="animate-fade-in-up stagger-1">
            <p className="text-xl md:text-2xl text-gray-300 mb-8 max-w-3xl mx-auto leading-relaxed">
              Take control of your PCOS journey with intelligent tracking, personalized insights, 
              and compassionate support designed specifically for you.
            </p>
          </div>

          <div className="animate-fade-in-up stagger-2">
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link
                to="/signup"
                className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-8 py-4 rounded-full text-lg font-semibold hover:from-pink-700 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                Start Your Journey
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16 animate-fade-in-up">
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Everything You Need in One Beautiful App
            </h2>
            <p className="text-xl text-gray-300 max-w-2xl mx-auto">
              Comprehensive tools designed to help you understand and manage your PCOS with confidence
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className={`pcos-card p-8 group hover:scale-105 transition-all duration-500 animate-fade-in-up stagger-${index + 1}`}
              >
                <div className={`w-16 h-16 bg-gradient-to-r ${feature.gradient} rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="w-8 h-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-white">
                  {feature.title}
                </h3>
                <p className="text-gray-300 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="animate-fade-in-up">
            <h2 className="text-4xl font-bold mb-6 bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Ready to Transform Your PCOS Journey?
            </h2>
            <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
              Join thousands of women who are taking control of their health with our comprehensive PCOS management platform.
            </p>
            <Link
              to="/signup"
              className="bg-gradient-to-r from-pink-600 to-purple-600 text-white px-10 py-5 rounded-full text-xl font-semibold hover:from-pink-700 hover:to-purple-700 transition-all duration-300 shadow-lg hover:shadow-xl transform hover:scale-105 inline-block"
            >
              Get Started Now
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default PreLoginLanding;
