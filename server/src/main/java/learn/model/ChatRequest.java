package learn.model;

import java.util.List;

/**
 * One question for a model, in the words of this product and of no supplier.
 *
 * @param model    the name the supplier uses for the model
 * @param messages the conversation, oldest first
 * @param json     true when the answer should be JSON
 */
public record ChatRequest(String model, List<Message> messages, boolean json) {

    /** @param role "user" or "assistant" */
    public record Message(String role, String content) {}
}
