import React, { useEffect, useRef, useState, useCallback } from 'react';
import { EditorState, StateField, StateEffect } from '@codemirror/state';
import { EditorView, Decoration, type DecorationSet, WidgetType } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { type ValidationRule } from '../../types/lesson';

// Custom decorations for educational features
const errorMark = Decoration.mark({ 
  class: 'cm-error-highlight',
  attributes: { title: 'Error in this code' }
});

const hintMark = Decoration.mark({ 
  class: 'cm-hint-highlight',
  attributes: { title: 'Hint: Check this part' }
});

const successMark = Decoration.mark({ 
  class: 'cm-success-highlight',
  attributes: { title: 'Correct!' }
});

// Widget for inline hints
class HintWidget extends WidgetType {
  private message: string;
  
  constructor(message: string) {
    super();
    this.message = message;
  }

  toDOM() {
    const wrapper = document.createElement('span');
    wrapper.className = 'cm-hint-widget';
    wrapper.innerHTML = `
      <span class="cm-hint-icon">💡</span>
      <span class="cm-hint-text">${this.message}</span>
    `;
    return wrapper;
  }

  ignoreEvent() { 
    return true; 
  }
}

// State effects for managing decorations
const addErrorEffect = StateEffect.define<{from: number, to: number, message?: string}>();
const addHintEffect = StateEffect.define<{from: number, to: number, message?: string}>();
const addSuccessEffect = StateEffect.define<{from: number, to: number}>();
const clearDecorationEffect = StateEffect.define();
const addHintWidgetEffect = StateEffect.define<{pos: number, message: string}>();

// State field for educational decorations
const educationalDecorations = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    
    for (let effect of tr.effects) {
      if (effect.is(addErrorEffect)) {
        decorations = decorations.update({
          add: [errorMark.range(effect.value.from, effect.value.to)]
        });
      } else if (effect.is(addHintEffect)) {
        decorations = decorations.update({
          add: [hintMark.range(effect.value.from, effect.value.to)]
        });
      } else if (effect.is(addSuccessEffect)) {
        decorations = decorations.update({
          add: [successMark.range(effect.value.from, effect.value.to)]
        });
      } else if (effect.is(addHintWidgetEffect)) {
        decorations = decorations.update({
          add: [Decoration.widget({
            widget: new HintWidget(effect.value.message),
            side: 1
          }).range(effect.value.pos)]
        });
      } else if (effect.is(clearDecorationEffect)) {
        decorations = Decoration.none;
      }
    }
    return decorations;
  },
  provide: f => EditorView.decorations.from(f)
});

interface CodeEditorProps {
  initialCode?: string;
  language?: 'javascript' | 'python' | 'html' | 'css';
  theme?: 'light' | 'dark';
  readOnly?: boolean;
  showLineNumbers?: boolean;
  lessonId?: number;
  validationRules?: ValidationRule;
  onSubmit?: (code: string, validation: ValidationResult) => void;
  onChange?: (code: string) => void;
  className?: string;
}

interface ValidationResult {
  isValid: boolean;
  feedback: string;
  score: number;
  hints?: Array<{from: number, to: number, message: string}>;
  errors?: Array<{from: number, to: number, message: string}>;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  initialCode = '',
  language = 'javascript',
  theme = 'dark',
  readOnly = false,
  showLineNumbers: _showLineNumbers = true,
  lessonId,
  validationRules,
  onSubmit,
  onChange,
  className = ''
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const [code, setCode] = useState(initialCode);
  const [isValidating, setIsValidating] = useState(false);
  const [lastValidation, setLastValidation] = useState<ValidationResult | null>(null);

  // Get language extension
  const getLanguageExtension = (lang: string) => {
    switch (lang) {
      case 'javascript':
        return javascript();
      case 'python':
        return python();
      default:
        return javascript();
    }
  };

  // Initialize CodeMirror
  useEffect(() => {
    if (!editorRef.current) return;

    const extensions = [
      basicSetup,
      getLanguageExtension(language),
      educationalDecorations,
      EditorView.theme({
        '&': {
          fontSize: '14px',
          fontFamily: '"Fira Code", "Monaco", "Menlo", monospace'
        },
        '.cm-content': {
          padding: '16px',
          minHeight: '200px'
        },
        '.cm-editor': {
          borderRadius: '8px'
        },
        '.cm-error-highlight': {
          backgroundColor: 'rgba(239, 68, 68, 0.2)',
          borderBottom: '2px wavy #ef4444'
        },
        '.cm-hint-highlight': {
          backgroundColor: 'rgba(59, 130, 246, 0.2)',
          borderBottom: '2px solid #3b82f6'
        },
        '.cm-success-highlight': {
          backgroundColor: 'rgba(34, 197, 94, 0.2)',
          borderBottom: '2px solid #22c55e'
        },
        '.cm-hint-widget': {
          display: 'inline-flex',
          alignItems: 'center',
          backgroundColor: '#fef3c7',
          border: '1px solid #f59e0b',
          borderRadius: '4px',
          padding: '2px 6px',
          fontSize: '12px',
          marginLeft: '4px'
        },
        '.cm-hint-icon': {
          marginRight: '4px'
        }
      }),
      EditorView.updateListener.of((update: any) => {
        if (update.docChanged) {
          const newCode = update.state.doc.toString();
          setCode(newCode);
          onChange?.(newCode);
        }
      })
    ];

    // Add theme
    if (theme === 'dark') {
      extensions.push(oneDark);
    }

    // Add readonly if specified
    if (readOnly) {
      extensions.push(EditorState.readOnly.of(true));
    }

    const state = EditorState.create({
      doc: initialCode,
      extensions
    });

    const view = new EditorView({
      state,
      parent: editorRef.current
    });

    setEditorView(view);

    return () => {
      view.destroy();
    };
  }, [initialCode, language, theme, readOnly, onChange]);

  // Validate code
  const validateCode = useCallback(async (codeToValidate: string): Promise<ValidationResult> => {
    if (!validationRules || !lessonId) {
      return { isValid: true, feedback: 'No validation rules defined', score: 100 };
    }

    try {
      const response = await fetch(`http://localhost:9000/api/lessons/${lessonId}/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify({ code: codeToValidate })
      });

      const result = await response.json();
      
      if (result.success) {
        return result.data.validation;
      } else {
        return { isValid: false, feedback: 'Validation failed', score: 0 };
      }
    } catch (error) {
      console.error('Validation error:', error);
      return { isValid: false, feedback: 'Error during validation', score: 0 };
    }
  }, [validationRules, lessonId]);

  // Apply validation decorations
  const applyValidationDecorations = useCallback((validation: ValidationResult) => {
    if (!editorView) return;

    // Clear existing decorations
    editorView.dispatch({
      effects: clearDecorationEffect.of(null)
    });

    // Add error decorations
    if (validation.errors) {
      validation.errors.forEach(error => {
        editorView.dispatch({
          effects: addErrorEffect.of({
            from: error.from,
            to: error.to,
            message: error.message
          })
        });
      });
    }

    // Add hint decorations
    if (validation.hints) {
      validation.hints.forEach(hint => {
        editorView.dispatch({
          effects: addHintEffect.of({
            from: hint.from,
            to: hint.to,
            message: hint.message
          })
        });
        
        // Add hint widget
        editorView.dispatch({
          effects: addHintWidgetEffect.of({
            pos: hint.to,
            message: hint.message
          })
        });
      });
    }

    // Add success decoration if valid
    if (validation.isValid && code.length > 0) {
      editorView.dispatch({
        effects: addSuccessEffect.of({
          from: 0,
          to: editorView.state.doc.length
        })
      });
    }
  }, [editorView, code]);

  // Handle code submission
  const handleSubmit = useCallback(async () => {
    if (!onSubmit || isValidating) return;

    setIsValidating(true);
    
    try {
      const validation = await validateCode(code);
      setLastValidation(validation);
      applyValidationDecorations(validation);
      onSubmit(code, validation);
    } catch (error) {
      console.error('Submission error:', error);
    } finally {
      setIsValidating(false);
    }
  }, [code, onSubmit, isValidating, validateCode, applyValidationDecorations]);

  // Handle run code (for testing without submission)
  const handleRunCode = useCallback(async () => {
    if (isValidating) return;

    setIsValidating(true);
    
    try {
      const validation = await validateCode(code);
      setLastValidation(validation);
      applyValidationDecorations(validation);
    } catch (error) {
      console.error('Run error:', error);
    } finally {
      setIsValidating(false);
    }
  }, [code, isValidating, validateCode, applyValidationDecorations]);

  return (
    <div className={`code-editor-container ${className}`}>
      <div 
        ref={editorRef} 
        className="code-editor border border-gray-300 rounded-lg overflow-hidden"
      />
      
      {/* Control buttons for interactive exercises */}
      {!readOnly && (validationRules || onSubmit) && (
        <div className="mt-4 flex items-center justify-between">
          <div className="flex space-x-3">
            <button
              onClick={handleRunCode}
              disabled={isValidating}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isValidating ? 'Running...' : 'Run Code'}
            </button>
            
            {onSubmit && (
              <button
                onClick={handleSubmit}
                disabled={isValidating}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                {isValidating ? 'Submitting...' : 'Submit'}
              </button>
            )}
          </div>
          
          {lastValidation && (
            <div className={`text-sm ${lastValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
              Score: {lastValidation.score}/100
            </div>
          )}
        </div>
      )}
      
      {/* Validation feedback */}
      {lastValidation && (
        <div className={`mt-3 p-3 rounded-lg ${
          lastValidation.isValid 
            ? 'bg-green-50 border border-green-200' 
            : 'bg-red-50 border border-red-200'
        }`}>
          <p className={`text-sm ${
            lastValidation.isValid ? 'text-green-800' : 'text-red-800'
          }`}>
            {lastValidation.feedback}
          </p>
        </div>
      )}

      {/* Custom CSS for CodeMirror styling */}
      <style>{`
        .code-editor-container .cm-editor {
          max-height: 400px;
          overflow-y: auto;
        }
        
        .code-editor-container .cm-focused {
          outline: 2px solid #3b82f6;
          outline-offset: -2px;
        }
      `}</style>
    </div>
  );
};